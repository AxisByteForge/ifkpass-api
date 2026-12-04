import * as cdk from 'aws-cdk-lib';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as apigatewayv2 from 'aws-cdk-lib/aws-apigatewayv2';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import { Construct } from 'constructs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const SERVICE_NAME = 'ifkpass-api';
const REGION = 'us-east-1';

export class IfkpassApiStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // IAM Role para a Lambda
    const lambdaRole = new iam.Role(this, 'ProxyLambdaRole', {
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
      description: 'Lambda execution role for IFKPass Proxy',
      roleName: `${SERVICE_NAME}-role`,
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName(
          'service-role/AWSLambdaBasicExecutionRole'
        )
      ]
    });

    lambdaRole.addToPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'stepfunctions:*',
          'logs:*',
          's3:*',
          'rekognition:*',
          'bedrock:*',
          'dynamodb:*',
          'textract:*',
          'sqs:*',
          'events:*',
          'states:*',
          'cognito-idp:*'
        ],
        resources: ['*']
      })
    );

    const logGroup = new logs.LogGroup(this, 'ProxyLambdaLogGroup', {
      logGroupName: `/aws/lambda/${SERVICE_NAME}`,
      retention: logs.RetentionDays.ONE_WEEK,
      removalPolicy: cdk.RemovalPolicy.DESTROY
    });

    const environment: Record<string, string> = {
      STAGE: SERVICE_NAME,
      SERVICE: SERVICE_NAME,
      VERSION: '1.0.0',
      NODE_ENV: process.env.NODE_ENV || 'dev',
      PORT: process.env.PORT || '3333',
      REGION: process.env.REGION || REGION,
      ACCOUNT_ID: process.env.ACCOUNT_ID || '',
      // Database
      DATABASE_URL: process.env.DATABASE_URL || '',
      // JWT (legacy + RSA keys)
      TOKEN_PREFIX: process.env.TOKEN_PREFIX || '',
      JWT_EXPIRATION: process.env.JWT_EXPIRATION || '',
      JWT_REFRESH_TOKEN_EXPIRATION:
        process.env.JWT_REFRESH_TOKEN_EXPIRATION || '',
      JWT_PRIVATE_KEY: process.env.JWT_PRIVATE_KEY || '',
      JWT_PUBLIC_KEY: process.env.JWT_PUBLIC_KEY || '',
      // Email
      RESEND_API_KEY: process.env.RESEND_API_KEY || '',
      RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL || '',
      // S3
      PROFILE_BUCKET_NAME: process.env.PROFILE_BUCKET_NAME || '',
      // Mercado Pago
      MERCADO_PAGO_ACCESS_TOKEN: process.env.MERCADO_PAGO_ACCESS_TOKEN || '',
      MERCADO_PAGO_PUBLIC_KEY: process.env.MERCADO_PAGO_PUBLIC_KEY || '',
      MERCADO_PAGO_WEBHOOK_URL: process.env.MERCADO_PAGO_WEBHOOK_URL || '',
      MERCADO_PAGO_WEBHOOK_SECRET:
        process.env.MERCADO_PAGO_WEBHOOK_SECRET || '',
      // Anuidade (R$) e prazo do desconto (MM-DD). Vazio = valor padrão do
      // código. Ver src/shared/lib/config/pricing.ts
      PRICE_COLORED: process.env.PRICE_COLORED || '',
      PRICE_COLORED_DISCOUNT: process.env.PRICE_COLORED_DISCOUNT || '',
      PRICE_BLACK: process.env.PRICE_BLACK || '',
      PRICE_BLACK_DISCOUNT: process.env.PRICE_BLACK_DISCOUNT || '',
      DISCOUNT_DEADLINE: process.env.DISCOUNT_DEADLINE || '',
      // Site (retorno do checkout do Mercado Pago)
      WEB_APP_URL: process.env.WEB_APP_URL || '',
      // TEMPORÁRIO (fase de testes): códigos de login fixos (praticante e
      // admin). Vazio = desligado. Ver src/shared/utils/testLogin.ts
      TEST_LOGIN_CODE: process.env.TEST_LOGIN_CODE || '',
      TEST_LOGIN_EMAILS: process.env.TEST_LOGIN_EMAILS || '',
      TEST_ADMIN_LOGIN_CODE: process.env.TEST_ADMIN_LOGIN_CODE || '',
      TEST_ADMIN_LOGIN_EMAILS: process.env.TEST_ADMIN_LOGIN_EMAILS || ''
    };

    const proxyFunction = new lambda.Function(this, 'ProxyFunction', {
      functionName: SERVICE_NAME,
      code: lambda.Code.fromAsset(
        join(dirname(fileURLToPath(import.meta.url)), '../../dist')
      ),
      handler: 'index.handler',
      runtime: lambda.Runtime.NODEJS_24_X,
      timeout: cdk.Duration.seconds(900),
      memorySize: 1024,
      logGroup,
      role: lambdaRole,
      environment,
      description: 'IFKPass Proxy Function',
      retryAttempts: 0,
      architecture: lambda.Architecture.X86_64
    });

    // Limpeza diária às 03:00 de Brasília (06:00 UTC): códigos de login
    // velhos, contas abandonadas e fotos sem dono. Chama a mesma Lambda com
    // { job: 'daily-cleanup' } — ver src/handlers/daily-cleanup.
    new events.Rule(this, 'DailyCleanupRule', {
      ruleName: `${SERVICE_NAME}-daily-cleanup`,
      description:
        'Limpeza diária do IFK Pass (tokens, contas abandonadas, fotos)',
      schedule: events.Schedule.cron({ minute: '0', hour: '6' }),
      targets: [
        new targets.LambdaFunction(proxyFunction, {
          event: events.RuleTargetInput.fromObject({ job: 'daily-cleanup' }),
          retryAttempts: 2
        })
      ]
    });

    // HTTP API em vez de REST API: mesmo comportamento de proxy (qualquer
    // método/caminho cai na mesma Lambda via rota catch-all $default), mas a
    // $1,00/milhão de requisições em vez de $3,50/milhão da REST API.
    // payloadFormatVersion 1.0 mantém o evento no mesmo formato que os
    // handlers já esperam (event.httpMethod, event.path) — zero mudança de código.
    // CORS para o site mobile-first (ifkpass-web). WEB_ORIGIN aceita várias
    // origens separadas por vírgula; o API Gateway responde o preflight
    // OPTIONS sozinho e injeta os headers CORS nas respostas da Lambda.
    const webOrigins = (process.env.WEB_ORIGIN || 'http://localhost:5173')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);

    // ID 'ProxyHttpApi' (não 'ProxyApi'): o CloudFormation não troca o tipo de
    // um recurso existente, então a HTTP API nasce com ID lógico novo e a REST
    // API antiga é removida no mesmo deploy (a URL mudou nessa migração).
    const api = new apigatewayv2.HttpApi(this, 'ProxyHttpApi', {
      apiName: SERVICE_NAME,
      createDefaultStage: false,
      corsPreflight: {
        allowOrigins: webOrigins,
        allowMethods: [
          apigatewayv2.CorsHttpMethod.GET,
          apigatewayv2.CorsHttpMethod.POST,
          apigatewayv2.CorsHttpMethod.OPTIONS
        ],
        allowHeaders: ['Content-Type', 'Authorization'],
        maxAge: cdk.Duration.hours(1)
      },
      defaultIntegration: new HttpLambdaIntegration(
        'ProxyIntegration',
        proxyFunction,
        { payloadFormatVersion: apigatewayv2.PayloadFormatVersion.VERSION_1_0 }
      )
    });

    // Stage nomeado (em vez do $default implícito) para manter a mesma URL
    // base que a REST API expunha (.../ifkpass-api/...).
    const stage = new apigatewayv2.HttpStage(this, 'ProxyApiStage', {
      httpApi: api,
      stageName: SERVICE_NAME,
      autoDeploy: true
    });

    new cdk.CfnOutput(this, 'ProxyFunctionName', {
      value: proxyFunction.functionName,
      description: 'Nome da função Lambda Proxy',
      exportName: `${SERVICE_NAME}-ProxyFunctionName`
    });

    new cdk.CfnOutput(this, 'ProxyFunctionArn', {
      value: proxyFunction.functionArn,
      description: 'ARN da função Lambda Proxy',
      exportName: `${SERVICE_NAME}-ProxyFunctionArn`
    });

    new cdk.CfnOutput(this, 'LambdaRoleArn', {
      value: lambdaRole.roleArn,
      description: 'ARN da role de execução da Lambda',
      exportName: `${SERVICE_NAME}-LambdaRoleArn`
    });

    new cdk.CfnOutput(this, 'ApiGatewayUrl', {
      value: stage.url,
      description: 'Endpoint público do API Gateway (Lambda proxy)',
      exportName: `${SERVICE_NAME}-ApiGatewayUrl`
    });
  }
}

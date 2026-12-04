import { APIGatewayProxyEvent } from 'aws-lambda';
import { getPayment } from '@/infra/mercado-pago/mercado-pago.service';
import { payCard } from '@/services/pay-card/pay-card.service';
import { verifyMercadoPagoSignature } from '@/shared/utils/verifyMercadoPagoSignature';

function extractPaymentId(
  event: APIGatewayProxyEvent,
  body: any
): string | null {
  if (body?.data?.id) return body.data.id as string;
  if (event.queryStringParameters?.id) return event.queryStringParameters.id;
  if (event.queryStringParameters?.['data.id']) {
    return event.queryStringParameters['data.id'];
  }
  return null;
}

const header = (event: APIGatewayProxyEvent, name: string) => {
  const headers = event.headers ?? {};
  const key = Object.keys(headers).find((k) => k.toLowerCase() === name);
  return key ? headers[key] : undefined;
};

async function mercadoPagoWebhook(event: APIGatewayProxyEvent) {
  try {
    const body = event.body ? JSON.parse(event.body) : {};

    // Assinatura do Mercado Pago: o data.id do manifesto é o da URL da
    // notificação (?data.id=...); body.data.id só como fallback.
    const signature = verifyMercadoPagoSignature({
      xSignature: header(event, 'x-signature'),
      xRequestId: header(event, 'x-request-id'),
      dataId:
        event.queryStringParameters?.['data.id'] ??
        (body?.data?.id != null ? String(body.data.id) : undefined),
      secret: process.env.MERCADO_PAGO_WEBHOOK_SECRET
    });

    if (!signature.valid) {
      console.warn('[webhook] assinatura recusada', {
        reason: signature.reason
      });
      return {
        statusCode: signature.reason === 'missing_secret' ? 500 : 401,
        body: JSON.stringify({ message: 'Invalid signature' })
      };
    }

    const paymentId = extractPaymentId(event, body);

    if (!paymentId) {
      return {
        statusCode: 400,
        body: JSON.stringify({
          message: 'Payment identifier not provided.'
        })
      };
    }

    const payment = await getPayment(paymentId);

    if (!payment.userId) {
      return {
        statusCode: 400,
        body: JSON.stringify({
          message: 'Payment without associated user.'
        })
      };
    }

    const result = await payCard({
      userId: payment.userId,
      action: 'complete-payment',
      paymentStatus: payment.status,
      paymentId
    });

    if (result.isLeft()) {
      const { reason, statusCode } = result.value;
      return {
        statusCode,
        body: JSON.stringify({ message: reason })
      };
    }

    return {
      statusCode: 200,
      body: JSON.stringify({
        message: 'Payment synchronized successfully.',
        result: result.value
      })
    };
  } catch (error) {
    return {
      statusCode: 500,
      body: JSON.stringify({
        message:
          error instanceof Error
            ? error.message
            : 'Internal error processing Mercado Pago webhook.'
      })
    };
  }
}

export { mercadoPagoWebhook };

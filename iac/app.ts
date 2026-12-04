#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { KentouryukaipassApiStack } from './stacks/kentouryukaipass-api-stack';
import 'dotenv/config';

const app = new cdk.App();

new KentouryukaipassApiStack(app, 'kentouryukaipass-api', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION
  }
});

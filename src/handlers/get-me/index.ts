import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { RequestHeaders } from '@/shared/types/headers.type';
import { getMe as getMeService } from '@/services/get-me/get-me.service';
import { verifyToken } from '@/infra/jwt/jwt.service';

export const getMe = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  const headers = event.headers as Partial<RequestHeaders>;
  const tokenResult = verifyToken(
    headers.Authorization ?? headers.authorization ?? ''
  );

  if (tokenResult.isLeft()) {
    const { reason, statusCode } = tokenResult.value;
    return {
      statusCode,
      body: JSON.stringify({ message: reason })
    };
  }

  const result = await getMeService({ userId: tokenResult.value.id });

  if (result.isLeft()) {
    const { reason, statusCode } = result.value;
    return {
      statusCode,
      body: JSON.stringify({ message: reason })
    };
  }

  return {
    statusCode: 200,
    body: JSON.stringify(result.value)
  };
};

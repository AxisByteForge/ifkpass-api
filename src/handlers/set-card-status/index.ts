import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { z } from 'zod';
import { RequestHeaders } from '@/shared/types/headers.type';
import { setCardStatus as setCardStatusService } from '@/services/set-card-status/set-card-status.service';
import { REVOCATION_REASON_MAX } from '@/services/set-card-status/set-card-status.service.interface';
import { verifyToken } from '@/infra/jwt/jwt.service';
import { mapZodErrorToFailure } from '@/shared/utils/map-error-to-failure';

const schema = z.object({
  userId: z.string(),
  action: z.enum(['revoke', 'reinstate']),
  reason: z.string().max(REVOCATION_REASON_MAX).optional()
});

export const setCardStatus = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  try {
    const headers = event.headers as Partial<RequestHeaders>;
    const tokenResult = verifyToken(
      headers.Authorization ?? headers.authorization ?? ''
    );

    if (tokenResult.isLeft()) {
      const { reason, statusCode } = tokenResult.value;
      return { statusCode, body: JSON.stringify({ message: reason }) };
    }

    const token = tokenResult.value;

    if (!token.isAdmin) {
      return {
        statusCode: 403,
        body: JSON.stringify({
          message: 'Administrator required to change card status'
        })
      };
    }

    const body = schema.parse(JSON.parse(event.body || '{}'));
    const result = await setCardStatusService({ ...body, adminId: token.id });

    if (result.isLeft()) {
      const { reason, statusCode } = result.value;
      return { statusCode, body: JSON.stringify({ message: reason }) };
    }

    return { statusCode: 200, body: JSON.stringify(result.value) };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const failure = mapZodErrorToFailure(error);
      return {
        statusCode: failure.statusCode,
        body: JSON.stringify({ message: failure.reason })
      };
    }

    throw error;
  }
};

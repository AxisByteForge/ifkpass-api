import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { z } from 'zod';
import { RequestHeaders } from '@/shared/types/headers.type';
import { listUsers as listUsersService } from '@/services/list-users/list-users.service';
import { USER_STATUSES } from '@/services/list-users/list-users.service.interface';
import { verifyToken } from '@/infra/jwt/jwt.service';
import { mapZodErrorToFailure } from '@/shared/utils/map-error-to-failure';

const querySchema = z.object({
  status: z.enum(USER_STATUSES).optional(),
  search: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0)
});

export const listUsers = async (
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

    if (!tokenResult.value.isAdmin) {
      return {
        statusCode: 403,
        body: JSON.stringify({
          message: 'Administrator required to list users'
        })
      };
    }

    const params = event.queryStringParameters ?? {};
    const query = querySchema.parse({
      status: params.status || undefined,
      search: params.search || undefined,
      limit: params.limit,
      offset: params.offset
    });

    const result = await listUsersService(query);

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

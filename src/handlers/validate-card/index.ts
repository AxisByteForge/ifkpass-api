import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { z } from 'zod';
import { validateCard as validateCardService } from '@/services/validate-card/validate-card.service';
import { mapZodErrorToFailure } from '@/shared/utils/map-error-to-failure';

// Public route: the router only matches exact paths, so the cardId travels in
// the query string instead of the path.
const querySchema = z.object({
  cardId: z
    .string()
    .trim()
    .regex(/^KTY-\d{4}-[0-9a-fA-F-]{36}$/, 'Invalid card code')
});

export const validateCard = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  try {
    const query = querySchema.parse({
      cardId: event.queryStringParameters?.cardId
    });

    const result = await validateCardService({ cardId: query.cardId });

    if (result.isLeft()) {
      const { reason, statusCode } = result.value;
      return {
        statusCode,
        body: JSON.stringify({ message: reason })
      };
    }

    return {
      statusCode: 200,
      headers: { 'Cache-Control': 'no-store' },
      body: JSON.stringify(result.value)
    };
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

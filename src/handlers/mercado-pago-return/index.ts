import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { buildPaymentReturnRedirect } from '@/shared/utils/buildPaymentReturnRedirect';

// Rota pública usada como back_url do checkout: o Mercado Pago só faz o
// retorno automático para URL https, então ele volta para a API e a API
// redireciona (302) para a tela de retorno do site.
const mercadoPagoReturn = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  const webAppUrl = process.env.WEB_APP_URL;

  if (!webAppUrl) {
    return {
      statusCode: 500,
      body: JSON.stringify({ message: 'WEB_APP_URL not configured' })
    };
  }

  return {
    statusCode: 302,
    headers: {
      Location: buildPaymentReturnRedirect(
        webAppUrl,
        event.queryStringParameters
      ),
      'Cache-Control': 'no-store'
    },
    body: ''
  };
};

export { mercadoPagoReturn };

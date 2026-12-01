import axios from 'axios';
import config from 'config';

const paymentsApiUrl: string = config.get('payments.apiUrl');

async function createCardPayment(headers, body, returnUrl, serviceRequestReference?: string, hasServiceRequestAlready?: string): Promise<any> {
  const useServiceRequest = hasServiceRequestAlready === 'Yes' && serviceRequestReference;
  const url = useServiceRequest
    ? `${paymentsApiUrl}/service-request/${serviceRequestReference}/card-payments`
    : `${paymentsApiUrl}/card-payments`;

  // Service request endpoint only needs Authorization and ServiceAuthorization headers
  // Legacy endpoint needs return-url and service-callback-url headers
  const options = useServiceRequest
    ? {
      headers: {
        Authorization: headers.userToken,
        ServiceAuthorization: headers.serviceToken
      }
    }
    : {
      headers: {
        Authorization: headers.userToken,
        ServiceAuthorization: headers.serviceToken,
        'return-url': returnUrl,
        'service-callback-url': `${config.get('iaPayments.apiUrl')}/payment-updates`
      }
    };
  const response = await axios.post(url, body, options);
  return response.data;
}

async function paymentDetails(headers, paymentReference): Promise<any> {
  const uri = `${paymentsApiUrl}/card-payments/${paymentReference}/status`;
  const options = {
    headers: {
      Authorization: headers.userToken,
      ServiceAuthorization: headers.serviceToken
    }
  };
  console.info(`[Payments API] Getting payment details from: ${uri}`);
  const response = await axios.get(uri, options);
  console.info(`[Payments API] Payment details response: ${JSON.stringify(response.data)}`);
  return JSON.stringify(response.data);
}

export {
  createCardPayment,
  paymentDetails
};

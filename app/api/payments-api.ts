import axios from 'axios';
import config from 'config';

const paymentsApiUrl: string = config.get('payments.apiUrl');

async function createCardPayment(headers, body, serviceRequestReference: string): Promise<any> {
  const url = `${paymentsApiUrl}/service-request/${serviceRequestReference}/card-payments`;
  const options = {
    headers: {
      Authorization: headers.userToken,
      ServiceAuthorization: headers.serviceToken
    }
  };
  const response = await axios.post(url, body, options);
  return response.data;
}

async function paymentDetails(headers, paymentReference): Promise<any> {
  const uri = `${paymentsApiUrl}/card-payments/${paymentReference}/statuses`;
  const options = {
    headers: {
      Authorization: headers.userToken,
      ServiceAuthorization: headers.serviceToken
    }
  };
  const response = await axios.get(uri, options);
  console.info(`[Payments API] GET ${uri} - Response: ${JSON.stringify(response.data)}`);
  return JSON.stringify(response.data);
}

async function paymentStatusByInternalReference(headers, internalReference: string): Promise<any> {
  const uri = `${paymentsApiUrl}/card-payments/${internalReference}/status`;
  const options = {
    headers: {
      Authorization: headers.userToken,
      ServiceAuthorization: headers.serviceToken
    }
  };
  const response = await axios.get(uri, options);
  console.info(`[Payments API] GET ${uri} - Response: ${JSON.stringify(response.data)}`);
  return JSON.stringify(response.data);
}

export {
  createCardPayment,
  paymentDetails,
  paymentStatusByInternalReference
};

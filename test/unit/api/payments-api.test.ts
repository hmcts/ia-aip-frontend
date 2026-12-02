import axios from 'axios';
import * as paymentsApi from '../../../app/api/payments-api';
import { expect, sinon } from '../../utils/testUtils';

describe('payments-api', () => {
  let rpGetStub: sinon.SinonStub;
  let rpPostStub: sinon.SinonStub;
  let sandbox: sinon.SinonSandbox;
  const headers = {
    userToken: 'aUserToken',
    serviceToken: 'aServiceToken'
  };
  let data;
  beforeEach(() => {
    sandbox = sinon.createSandbox();
    data = {};
    rpGetStub = sandbox.stub(axios, 'get').resolves({});
    rpPostStub = sandbox.stub(axios, 'post').resolves({ data: data });
  });

  afterEach(() => {
    sandbox.restore();
  });

  it('should call service request card payment endpoint', async () => {
    await paymentsApi.createCardPayment(headers, {}, 'http://aReturnUrl', 'theServiceRequestRef', 'Yes');

    expect(rpPostStub.called).to.equal(true);
    expect(rpPostStub.firstCall.args[0]).to.include('/service-request/theServiceRequestRef/card-payments');
    // Service request endpoint only needs Authorization and ServiceAuthorization headers
    expect(rpPostStub.firstCall.args[2].headers['Authorization']).to.equal('aUserToken');
    expect(rpPostStub.firstCall.args[2].headers['ServiceAuthorization']).to.equal('aServiceToken');
    expect(rpPostStub.firstCall.args[2].headers['service-callback-url']).to.be.undefined;
    expect(rpPostStub.firstCall.args[2].headers['return-url']).to.be.undefined;
  });

  it('should call legacy card payment endpoint when hasServiceRequestAlready is not Yes', async () => {
    await paymentsApi.createCardPayment(headers, {}, 'http://aReturnUrl', 'theServiceRequestRef', 'No');

    expect(rpPostStub.called).to.equal(true);
    expect(rpPostStub.firstCall.args[0]).to.include('/card-payments');
    expect(rpPostStub.firstCall.args[0]).to.not.include('/service-request');
    expect(rpPostStub.firstCall.args[2].headers['service-callback-url']).to.include('/payment-updates');
  });

  it('should call legacy card payment endpoint when hasServiceRequestAlready is undefined', async () => {
    await paymentsApi.createCardPayment(headers, {}, 'http://aReturnUrl');

    expect(rpPostStub.called).to.equal(true);
    expect(rpPostStub.firstCall.args[0]).to.include('/card-payments');
    expect(rpPostStub.firstCall.args[0]).to.not.include('/service-request');
    expect(rpPostStub.firstCall.args[2].headers['service-callback-url']).to.include('/payment-updates');
  });

  it('should call paymentsDetails endpoint', async () => {
    await paymentsApi.paymentDetails(headers, 'paymentRef');

    expect(rpGetStub.called).to.equal(true);
    expect(rpGetStub.firstCall.args[0]).to.include('/card-payments/paymentRef/statuses');
  });
});

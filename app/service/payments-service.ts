import config from 'config';
import { Request, Response } from 'express';
import * as paymentApi from '../api/payments-api';
import { Events } from '../data/events';
import { paths } from '../paths';
import { getUrl } from '../utils/url-utils';
import { AuthenticationService, SecurityHeaders } from './authentication-service';
import UpdateAppealService from './update-appeal-service';

export default class PaymentService {
  private authenticationService: AuthenticationService;
  private updateAppealService: UpdateAppealService;

  constructor(authenticationService: AuthenticationService, updateAppealService: UpdateAppealService) {
    this.authenticationService = authenticationService;
    this.updateAppealService = updateAppealService;
  }

  // TODO: use the actual fee to initiate the payment
  async createCardPayment(req: Request, fee) {
    const securityHeaders: SecurityHeaders = await this.authenticationService.getSecurityHeaders(req);
    const serviceRequestReference = req.session.appeal.serviceRequestReference;
    const hasServiceRequestAlready = req.session.appeal.hasServiceRequestAlready;
    const ccdCaseId = req.session.appeal.ccdCaseId;
    const appealReferenceNumber = req.session.appeal.appealReferenceNumber;
    const returnUrl = getUrl(req.protocol, req.hostname, paths.common.finishPayment);
    const paymentsApiUrl: string = config.get('payments.apiUrl');
    const iaPaymentsApiUrl: string = config.get('iaPayments.apiUrl');
    const useServiceRequest = hasServiceRequestAlready === 'Yes' && serviceRequestReference;
    const paymentEndpoint = useServiceRequest
      ? `${paymentsApiUrl}/service-request/${serviceRequestReference}/card-payments`
      : `${paymentsApiUrl}/card-payments`;
    // Service request uses ia-payments-api callback URL, legacy uses frontend return URL
    const serviceRequestReturnUrl = `${iaPaymentsApiUrl}/service-request-update`;

    // Service request endpoint requires a simpler body format
    const body = useServiceRequest
      ? {
        amount: Number(fee.calculated_amount),
        currency: 'GBP',
        language: 'EN',
        'return-url': serviceRequestReturnUrl
      }
      : {
        amount: fee.calculated_amount,
        case_reference: appealReferenceNumber,
        ccd_case_number: ccdCaseId,
        channel: 'online',
        currency: 'GBP',
        description: 'Appealing an immigration or asylum decision',
        service: 'IAC',
        case_type: 'Asylum',
        fees: [ fee ]
      };

    req.app.locals.logger.trace(`Creating card payment - ccdCaseId: ${ccdCaseId}, useServiceRequest: ${useServiceRequest}, endpoint: ${paymentEndpoint}`, 'Payments Service');

    const event = req.session.appeal.appealStatus === 'appealStarted' ? Events.EDIT_APPEAL : Events.PAYMENT_APPEAL;

    const results = await paymentApi.createCardPayment(securityHeaders, body, returnUrl, serviceRequestReference, hasServiceRequestAlready);

    const paymentReference = results.payment_reference || results.reference;
    req.app.locals.logger.trace(`Payment created - reference: ${paymentReference}, nextUrl: ${results.next_url || results._links?.next_url?.href}`, 'Payments Service');

    // Set payment reference in session immediately after creating card payment
    req.session.appeal = {
      ...req.session.appeal,
      paymentReference: paymentReference,
      hasServiceRequestAlready: hasServiceRequestAlready,
      serviceRequestReference: serviceRequestReference
    };

    const appeal: Appeal = {
      ...req.session.appeal,
      paymentReference: paymentReference
    };
    const appealUpdated: Appeal = await this.updateAppealService.submitEventRefactored(event, appeal, req.idam.userDetails.uid, req.cookies['__auth-token'], true);

    req.session.refreshCasesList = true;
    req.session.appeal = {
      ...req.session.appeal,
      ...appealUpdated
    };
    return results;
  }

  async getPaymentDetails(req: Request, paymentReference) {
    req.app.locals.logger.trace(`Getting payment details for paymentReference: ${paymentReference}`, 'Payments Service');
    const securityHeaders: SecurityHeaders = await this.authenticationService.getSecurityHeaders(req);
    const paymentDetails = await paymentApi.paymentDetails(securityHeaders, paymentReference);
    req.app.locals.logger.trace(`Payment details response: ${paymentDetails}`, 'Payments Service');
    return paymentDetails;
  }

  async initiatePayment(req: Request, res: Response, fee: any) {
    // Refresh appeal data from CCD to get latest serviceRequestReference and hasServiceRequestAlready
    const caseId = req.session.appeal?.ccdCaseId;
    if (caseId) {
      await this.updateAppealService.loadAppealByCaseId(caseId, req);
    }

    req.app.locals.logger.trace(`Initiating payment for ccdCaseId: ${req.session.appeal?.ccdCaseId}`, 'Payments Service');
    const { paymentReference } = req.session.appeal || null;
    if (paymentReference) {
      const paymentDetails = JSON.parse(await this.getPaymentDetails(req, req.session.appeal.paymentReference));
      req.app.locals.logger.trace(`Existing payment - reference: ${paymentReference}, status: ${paymentDetails.status}`, 'Payments Service');
      if (paymentDetails.status === 'Initiated') {
        req.app.locals.logger.trace('Payment already initiated, creating new payment', 'Payments Service');
      } else if (!req.session.appeal.application.refundConfirmationApplied && paymentDetails.status === 'Success') {
        return res.redirect(paths.common.finishPayment);
      }
    }
    const response = await this.createCardPayment(req, fee);
    const nextUrl = response.next_url || response._links?.next_url?.href;
    req.app.locals.logger.trace(`Redirecting to GOV.UK Pay: ${nextUrl}`, 'Payments Service');
    return res.redirect(nextUrl);
  }
}

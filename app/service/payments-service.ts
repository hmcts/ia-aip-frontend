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

  async generateServiceRequest(req: Request): Promise<string> {
    const ccdCaseId = req.session.appeal.ccdCaseId;
    req.app.locals.logger.trace(
      `Service request reference not found for ccdCaseId: ${ccdCaseId}, generating service request`,
      'Payments Service'
    );
    try {
      const appealWithServiceRequest: Appeal = await this.updateAppealService.submitEventRefactored(
        Events.GENERATE_SERVICE_REQUEST,
        req.session.appeal,
        req.idam.userDetails.uid,
        req.cookies['__auth-token'],
        true
      );
      const serviceRequestReference = appealWithServiceRequest.serviceRequestReference;
      req.session.appeal = {
        ...req.session.appeal,
        ...appealWithServiceRequest
      };
      req.app.locals.logger.trace(
        `Service request generated - ccdCaseId: ${ccdCaseId}, serviceRequestReference: ${serviceRequestReference || 'Service Request generation failed'}`,
        'Payments Service'
      );

      if (!serviceRequestReference) {
        req.app.locals.logger.exception(
          `Service request generation returned empty reference for ccdCaseId: ${ccdCaseId}`,
          'Payments Service'
        );
        throw new Error('Service request generation failed - no reference returned');
      }
      return serviceRequestReference;
    } catch (error) {
      req.app.locals.logger.exception(
        `Failed to generate service request for ccdCaseId: ${ccdCaseId}, error: ${error}`,
        'Payments Service'
      );
      throw error;
    }
  }

  // TODO: use the actual fee to initiate the payment
  async createCardPayment(req: Request, fee) {
    const securityHeaders: SecurityHeaders = await this.authenticationService.getSecurityHeaders(req);
    let serviceRequestReference = req.session.appeal.serviceRequestReference;
    const ccdCaseId = req.session.appeal.ccdCaseId;
    const appealPaymentConfirmationUrl = getUrl(req.protocol, req.hostname, paths.common.appealPaymentConfirmation.replace(':ccdCaseId', ccdCaseId || ''));

    // If service request reference doesn't exist, generate it using CCD event
    if (!serviceRequestReference) {
      serviceRequestReference = await this.generateServiceRequest(req);
    }

    const body = {
      amount: Number(fee.calculated_amount),
      currency: 'GBP',
      language: 'EN',
      'return-url': appealPaymentConfirmationUrl
    };

    const event = req.session.appeal.appealStatus === 'appealStarted' ? Events.EDIT_APPEAL : Events.PAYMENT_APPEAL;
    req.app.locals.logger.trace(
      `Creating card payment - ccdCaseId: ${ccdCaseId}, appealStatus: ${req.session.appeal.appealStatus}, serviceRequestReference: ${serviceRequestReference || 'Service Request not created'}, event: ${event.id}`,
      'Payments Service'
    );

    const results = await paymentApi.createCardPayment(securityHeaders, body, serviceRequestReference);

    const paymentReference = results.payment_reference;
    req.app.locals.logger.trace(`Payment created - reference: ${paymentReference}, nextUrl: ${results.next_url}`, 'Payments Service');

    // Set payment reference in session immediately after creating card payment
    req.session.appeal = {
      ...req.session.appeal,
      paymentReference: paymentReference,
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

  async getPaymentStatusByInternalReference(req: Request, internalReference: string) {
    req.app.locals.logger.trace(`Getting payment status for internalReference: ${internalReference}`, 'Payments Service');
    const securityHeaders: SecurityHeaders = await this.authenticationService.getSecurityHeaders(req);
    const paymentStatus = await paymentApi.paymentStatusByInternalReference(securityHeaders, internalReference);
    req.app.locals.logger.trace(`Payment status response: ${paymentStatus}`, 'Payments Service');
    return paymentStatus;
  }

  async initiatePayment(req: Request, res: Response, fee: any) {
    // Refresh appeal data from CCD to get latest serviceRequestReference
    const caseId = req.session.appeal?.ccdCaseId;
    if (caseId) {
      await this.updateAppealService.loadAppealByCaseId(caseId, req);
    }

    req.app.locals.logger.trace(`Initiating payment for ccdCaseId: ${req.session.appeal?.ccdCaseId}`, 'Payments Service');
    const { paymentReference } = req.session.appeal || null;
    if (paymentReference) {
      const paymentDetails = JSON.parse(await this.getPaymentDetails(req, req.session.appeal.paymentReference));
      req.app.locals.logger.trace(`Existing payment - reference: ${paymentReference}, status: ${paymentDetails.status}`, 'Payments Service');
      if (!req.session.appeal.application.refundConfirmationApplied && paymentDetails.status === 'Success') {
        return res.redirect(paths.common.finishPayment);
      }
    }
    const response = await this.createCardPayment(req, fee);
    const nextUrl = response.next_url;
    req.app.locals.logger.trace(`Redirecting to GOV.UK Pay: ${nextUrl}`, 'Payments Service');
    return res.redirect(nextUrl);
  }
}

import { NextFunction, Request, Response, Router } from 'express';
import moment from 'moment';
import i18n from '../../../locale/en.json';
import { appealTypes } from '../../data/appeal-types';
import { FEATURE_FLAGS } from '../../data/constants';
import { Events } from '../../data/events';
import { nationalityList } from '../../data/nationality-list';
import { appealOutOfTimeMiddleware } from '../../middleware/outOfTime-middleware';
import { paths } from '../../paths';
import LaunchDarklyService from '../../service/launchDarkly-service';
import PaymentService from '../../service/payments-service';
import UpdateAppealService from '../../service/update-appeal-service';
import { getFee, payNowForApplicationNeeded } from '../../utils/payments-utils';
import { appealHasRemissionOption } from '../../utils/remission-utils';
import { addSummaryRow, Delimiter } from '../../utils/summary-list';
import { formatTextForCYA } from '../../utils/utils';
import { createStructuredError, statementOfTruthValidation } from '../../utils/validations/fields-validations';

async function createSummaryRowsFrom(req: Request) {
  const paymentsFlag = await LaunchDarklyService.getInstance().getVariation(req, FEATURE_FLAGS.CARD_PAYMENTS, false);
  const dlrmFeeRemissionFlag = await LaunchDarklyService.getInstance().getVariation(req, FEATURE_FLAGS.DLRM_FEE_REMISSION_FEATURE_FLAG, false);
  const dlrmInternalFeatureFlag = await LaunchDarklyService.getInstance().getVariation(req, FEATURE_FLAGS.DLRM_INTERNAL_FEATURE_FLAG, false);

  const { application } = req.session.appeal;
  const appealTypeNames: string[] = application.appealType.split(',').map(appealTypeInstance => {
    return i18n.appealTypes[appealTypeInstance].name;
  });
  const nationality = application.personalDetails.stateless === 'isStateless' ? 'Stateless' : nationalityList.find(country => country.value === application.personalDetails.nationality).name;
  const appealType = appealTypes.find(appeal => appeal.value === application.appealType).name;
  const editParameter = '?edit';
  const appellantInUk: boolean = (application.appellantInUk === 'Yes') || false;

  const rows = [
    addSummaryRow(
      i18n.pages.checkYourAnswers.rowTitles.appellantInUk,
      [application.appellantInUk],
      paths.appealStarted.appealOutOfCountry + editParameter
    ),
    addSummaryRow(
      i18n.pages.checkYourAnswers.rowTitles.appealType,
      [appealType],
      paths.appealStarted.typeOfAppeal + editParameter
    )
  ];

  if (application.dateClientLeaveUk && application.dateClientLeaveUk.year && application.appealType === 'protection') {
    const decisionLetterReceivedDateRow = addSummaryRow(
      i18n.pages.checkYourAnswers.rowTitles.whatDateDidYouLeaveTheUKAfterYourProtectionClaimWasRefused,
      [application.dateClientLeaveUk.day, moment.months(parseInt(application.dateClientLeaveUk.month, 10) - 1), application.dateClientLeaveUk.year],
      paths.appealStarted.oocProtectionDepartureDate + editParameter,
      Delimiter.SPACE);
    rows.push(decisionLetterReceivedDateRow);
  }

  if (application.outsideUkWhenApplicationMade && application.outsideUkWhenApplicationMade !== null) {
    const gwfReferenceNumberRow = addSummaryRow(
      i18n.pages.checkYourAnswers.rowTitles.outsideUKWhenApplicationWasMade,
      [application.outsideUkWhenApplicationMade],
      paths.appealStarted.oocHrEea + editParameter);
    rows.push(gwfReferenceNumberRow);
  }

  if (application.dateClientLeaveUk && application.dateClientLeaveUk.year && application.appealType !== 'protection') {
    const decisionLetterReceivedDateRow = addSummaryRow(
      i18n.pages.checkYourAnswers.rowTitles.whatDateDidYouLeaveTheUKAfterYourApplicationToStayInTheCountryWasRefused,
      [application.dateClientLeaveUk.day, moment.months(parseInt(application.dateClientLeaveUk.month, 10) - 1), application.dateClientLeaveUk.year],
      paths.appealStarted.oocHrInside + editParameter,
      Delimiter.SPACE);
    rows.push(decisionLetterReceivedDateRow);
  }

  if (application.gwfReferenceNumber && application.gwfReferenceNumber !== null) {
    const gwfReferenceNumberRow = addSummaryRow(i18n.pages.checkYourAnswers.rowTitles.gwfReferenceNumber,
      [application.gwfReferenceNumber],
      paths.appealStarted.gwfReference + editParameter);
    rows.push(gwfReferenceNumberRow);
  } else {
    const homeOfficeRefNumberRow = addSummaryRow(
      i18n.pages.checkYourAnswers.rowTitles.homeOfficeRefNumber,
      [application.homeOfficeRefNumber],
      paths.appealStarted.details + editParameter);
    rows.push(homeOfficeRefNumberRow);
  }

  const personalDetailsRows = [
    addSummaryRow(
      i18n.pages.checkYourAnswers.rowTitles.name,
      [application.personalDetails.givenNames, application.personalDetails.familyName],
      paths.appealStarted.name + editParameter,
      Delimiter.SPACE
    ),
    addSummaryRow(
      i18n.pages.checkYourAnswers.rowTitles.dob,
      [application.personalDetails.dob.day, moment.months(parseInt(application.personalDetails.dob.month, 10) - 1), application.personalDetails.dob.year],
      paths.appealStarted.dob + editParameter,
      Delimiter.SPACE
    ),
    addSummaryRow(
      i18n.pages.checkYourAnswers.rowTitles.nationality,
      [nationality],
      paths.appealStarted.nationality + editParameter
    )
  ];
  rows.push(...personalDetailsRows);

  if (application.decisionLetterReceivedDate && application.decisionLetterReceivedDate.year) {
    const decisionLetterReceivedDateRow = addSummaryRow(
      i18n.pages.checkYourAnswers.rowTitles.dateLetterReceived,
      [application.decisionLetterReceivedDate.day, moment.months(parseInt(application.decisionLetterReceivedDate.month, 10) - 1), application.decisionLetterReceivedDate.year],
      paths.appealStarted.letterReceived + editParameter,
      Delimiter.SPACE);
    rows.push(decisionLetterReceivedDateRow);
  } else {
    const dateLetterSentRow = addSummaryRow(
      i18n.pages.checkYourAnswers.rowTitles.dateLetterSent,
      [application.dateLetterSent.day, moment.months(parseInt(application.dateLetterSent.month, 10) - 1), application.dateLetterSent.year],
      paths.appealStarted.letterSent + editParameter,
      Delimiter.SPACE);
    rows.push(dateLetterSentRow);
  }

  if (application.appellantInUk) {

    if (appellantInUk) {
      const addressInUk = addSummaryRow(i18n.pages.checkYourAnswers.rowTitles.addressDetails,
        [...Object.values(application.personalDetails.address)],
        paths.appealStarted.enterAddress + editParameter,
        Delimiter.BREAK_LINE);
      rows.push(addressInUk);
    }

    if (!appellantInUk && application.appellantOutOfCountryAddress) {
      const oocAddress = addSummaryRow(i18n.pages.checkYourAnswers.rowTitles.addressDetails,
        [...Object.values(application.appellantOutOfCountryAddress)],
        paths.appealStarted.oocAddress + editParameter);
      rows.push(oocAddress);
    }

    const contactDetails = addSummaryRow(i18n.pages.checkYourAnswers.rowTitles.contactDetails,
      [application.contactDetails.email, application.contactDetails.phone],
      paths.appealStarted.contactDetails + editParameter,
      Delimiter.BREAK_LINE);

    rows.push(contactDetails);
  }

  if (application.hasSponsor) {

    const hasSponsor = addSummaryRow(i18n.pages.checkYourAnswers.rowTitles.hasSponsor,
      [...Object.values(application.hasSponsor)],
      paths.appealStarted.hasSponsorOrNlr + editParameter);
    rows.push(hasSponsor);

    if (['Yes'].includes(application.hasSponsor)) {
      if (application?.isSponsorSameAsNlr === 'Yes') {
        const isSponsorSameAsNlrRow = addSummaryRow(i18n.pages.checkYourAnswers.rowTitles.isSponsorSameAsNlr,
          [application.isSponsorSameAsNlr],
          paths.appealStarted.isSponsorSameAsNlr + editParameter);
        rows.push(isSponsorSameAsNlrRow);
      } else {
        const hasSponsorName = addSummaryRow(i18n.pages.checkYourAnswers.rowTitles.sponsorNameForDisplay,
          [...Object.values(application.sponsorNameForDisplay)],
          paths.appealStarted.sponsorName + editParameter);

        const hasSponsorAddress = addSummaryRow(i18n.pages.checkYourAnswers.rowTitles.sponsorAddressDetails,
          [...Object.values(application.sponsorAddress)],
          paths.appealStarted.sponsorAddress + editParameter,
          Delimiter.BREAK_LINE);

        const hasSponsorContactDetails = addSummaryRow(i18n.pages.checkYourAnswers.rowTitles.sponsorContactDetails,
          [application.sponsorContactDetails.email, application.sponsorContactDetails.phone],
          paths.appealStarted.sponsorContactDetails + editParameter,
          Delimiter.BREAK_LINE);

        const hasSponsorAuthorisation = addSummaryRow(i18n.pages.checkYourAnswers.rowTitles.sponsorAuthorisation,
          [...Object.values(application.sponsorAuthorisation)],
          paths.appealStarted.sponsorAuthorisation + editParameter);

        rows.push(hasSponsorName);
        rows.push(hasSponsorAddress);
        rows.push(hasSponsorContactDetails);
        rows.push(hasSponsorAuthorisation);
      }
    }
  }

  if (application.hasNonLegalRep) {

    const hasNonLegalRep = addSummaryRow(i18n.pages.checkYourAnswers.rowTitles.hasNonLegalRep,
      Object.values(application.hasNonLegalRep),
      paths.appealStarted.hasSponsorOrNlr + editParameter);
    rows.push(hasNonLegalRep);

    if (application.hasNonLegalRep === 'Yes') {
      const nlrDetails: NlrDetails = req.session.appeal?.nlrDetails;
      if (nlrDetails?.givenNames && nlrDetails?.familyName) {
        rows.push(addSummaryRow(i18n.pages.checkYourAnswers.rowTitles.nonLegalRepName,
          [nlrDetails.givenNames, nlrDetails.familyName], paths.appealStarted.nlrName + editParameter, Delimiter.SPACE));
      }
      const isSponsorSameAsNlr = req.session.appeal?.application?.isSponsorSameAsNlr === 'Yes'
        && req.session.appeal?.application?.hasSponsor === 'Yes';
      if (isSponsorSameAsNlr) {
        if (nlrDetails?.addressUk) {
          rows.push(addSummaryRow(i18n.pages.checkYourAnswers.rowTitles.nonLegalRepAddress,
            Object.values(nlrDetails.addressUk), paths.appealStarted.nlrAddress + editParameter, Delimiter.BREAK_LINE));
        }
      } else if (nlrDetails?.address) {
        rows.push(addSummaryRow(i18n.pages.checkYourAnswers.rowTitles.nonLegalRepAddress,
          nlrDetails.address.split('\n'), paths.appealStarted.nlrAddress + editParameter, Delimiter.BREAK_LINE));
      }
      if (nlrDetails?.emailAddress) {
        rows.push(addSummaryRow(i18n.pages.checkYourAnswers.rowTitles.nonLegalRepEmail,
          [nlrDetails.emailAddress], paths.appealStarted.nlrContactDetails + editParameter));
      }
      if (nlrDetails?.phoneNumber) {
        rows.push(addSummaryRow(i18n.pages.checkYourAnswers.rowTitles.nonLegalRepPhone,
          [nlrDetails.phoneNumber], paths.appealStarted.nlrContactDetails + editParameter));
      }
      if (req.session.appeal?.application?.isSponsorSameAsNlr) {
        rows.push(addSummaryRow(i18n.pages.checkYourAnswers.rowTitles.isSponsorSameAsNlr,
          [req.session.appeal.application.isSponsorSameAsNlr], paths.nonLegalRep.provideNlrIsSamePerson + editParameter));
      }
    }
  }

  const homeOfficeDecisionLetterRow = addSummaryRow(
    i18n.pages.checkYourAnswers.rowTitles.homeOfficeDecisionLetter,
    application.homeOfficeLetter.map(evidence => `<a class='govuk-link' target='_blank' rel='noopener noreferrer' href='${paths.common.documentViewer}/${evidence.fileId}'>${evidence.name}</a>`),
    paths.appealStarted.homeOfficeDecisionLetter + editParameter,
    Delimiter.BREAK_LINE
  );
  rows.push(homeOfficeDecisionLetterRow);

  if (dlrmInternalFeatureFlag) {
    const deportationOrderRow = addSummaryRow(
      i18n.pages.checkYourAnswers.rowTitles.deportationOrder,
      [application.deportationOrderOptions === 'Yes' ? i18n.pages.deportationOrder.cyaPageRowValueWhenYesSelected : i18n.pages.deportationOrder.cyaPageRowValueWhenNoSelected],
      paths.appealStarted.deportationOrder + editParameter,
      Delimiter.BREAK_LINE);

    rows.push(deportationOrderRow);
  }

  if (paymentsFlag) {
    let decisionType: string;
    if (['revocationOfProtection', 'deprivation'].includes(application.appealType)) {
      decisionType = req.session.appeal.application.rpDcAppealHearingOption;
    } else if (['protection', 'refusalOfHumanRights', 'refusalOfEu', 'euSettlementScheme'].includes(application.appealType)) {
      decisionType = req.session.appeal.application.decisionHearingFeeOption;
    }
    const decisionTypeRow = addSummaryRow(i18n.pages.checkYourAnswers.decisionType, [i18n.pages.checkYourAnswers[decisionType]], paths.appealStarted.decisionType);
    rows.push(decisionTypeRow);

    const { paAppealTypeAipPaymentOption = null } = req.session.appeal;
    if (paAppealTypeAipPaymentOption) {
      const payNowRow = addSummaryRow(
        i18n.pages.checkYourAnswers.rowTitles.paymentType,
        [i18n.pages.checkYourAnswers[paAppealTypeAipPaymentOption]],
        paths.appealStarted.payNow + editParameter
      );
      rows.push(payNowRow);
    }
  }

  if (dlrmFeeRemissionFlag) {
    const application = req.session.appeal.application;
    const remissionOption = application.remissionOption;
    const asylumSupportRefNumber = application.asylumSupportRefNumber;
    const helpWithFeesOption = application.helpWithFeesOption;
    const helpWithFeesRefNumber = application.helpWithFeesRefNumber;
    const localAuthorityLetter = application.localAuthorityLetters;
    if (remissionOption) {
      const feeStatementRow = addSummaryRow(
        i18n.pages.checkYourAnswers.rowTitles.feeStatement,
        [i18n.pages.remissionOptionPage.options[remissionOption].text],
        paths.appealStarted.feeSupport + editParameter
      );
      rows.push(feeStatementRow);
    }
    if (asylumSupportRefNumber) {
      const asylumSupportRefNumberRow = addSummaryRow(
        i18n.pages.checkYourAnswers.rowTitles.asylumSupportRefNumber,
        [asylumSupportRefNumber],
        paths.appealStarted.asylumSupport + editParameter
      );
      rows.push(asylumSupportRefNumberRow);
    }
    if (helpWithFeesOption) {
      let helpWithFeeValue = '';
      if (helpWithFeesOption === 'wantToApply') {
        helpWithFeeValue = i18n.pages.helpWithFees.checkAndSendWantToApply;
      } else if (helpWithFeesOption === 'willPayForAppeal') {
        helpWithFeeValue = i18n.pages.helpWithFees.checkAndSendWillPayForAppeal;
      } else {
        helpWithFeeValue = i18n.pages.helpWithFees.options[helpWithFeesOption].text;
      }

      const helpWithFeesRow = addSummaryRow(
        i18n.pages.checkYourAnswers.rowTitles.helpWithFees,
        [helpWithFeeValue],
        paths.appealStarted.helpWithFees + editParameter
      );
      rows.push(helpWithFeesRow);
    }
    if (helpWithFeesRefNumber) {
      const helpWithFeeRefNumberRow = addSummaryRow(
        i18n.pages.checkYourAnswers.rowTitles.helpWithFeesRefNumber,
        [helpWithFeesRefNumber],
        paths.appealStarted.helpWithFeesReferenceNumber + editParameter
      );
      rows.push(helpWithFeeRefNumberRow);
    }
    if (localAuthorityLetter && localAuthorityLetter.length > 0) {
      const localAuthorityLetterRow = addSummaryRow(
        i18n.pages.checkYourAnswers.rowTitles.localAuthorityLetter,
        application.localAuthorityLetters.map(evidence => `<a class='govuk-link' target='_blank' rel='noopener noreferrer' href='${paths.common.documentViewer}/${evidence.fileId}'>${evidence.name}</a>`),
        paths.appealStarted.localAuthorityLetter + editParameter,
        Delimiter.BREAK_LINE
      );
      rows.push(localAuthorityLetterRow);
    }
  }

  if (application.isAppealLate) {
    const lateAppealValue = [formatTextForCYA(application.lateAppeal.reason)];
    if (application.lateAppeal.evidence) {
      const urlHtml = `<p class="govuk-!-font-weight-bold">${i18n.pages.checkYourAnswers.rowTitles.supportingEvidence}</p><a class='govuk-link' target='_blank' rel='noopener noreferrer' href='${paths.common.documentViewer}/${application.lateAppeal.evidence.fileId}'>${application.lateAppeal.evidence.name}</a>`;
      lateAppealValue.push(urlHtml);
    }
    const lateAppealRow = addSummaryRow(i18n.pages.checkYourAnswers.rowTitles.appealLate, lateAppealValue, paths.appealStarted.appealLate);
    rows.push(lateAppealRow);
  }

  return rows;
}

function getCheckAndSend(paymentService: PaymentService) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      return res.render(
        'appeal-application/check-and-send.njk',
        await getCheckAndSendRenderObject(req, res, paymentService, null)
      );
    } catch (error) {
      next(error);
    }
  };
}

async function getCheckAndSendRenderObject(req: Request, res: Response, paymentService: PaymentService, error: ValidationErrors) {
  const defaultFlag = (process.env.DEFAULT_LAUNCH_DARKLY_FLAG === 'true');
  const paymentsFlag = await LaunchDarklyService.getInstance().getVariation(req, FEATURE_FLAGS.CARD_PAYMENTS, defaultFlag);
  const dlrmFeeRemissionFlag = await LaunchDarklyService.getInstance().getVariation(req, FEATURE_FLAGS.DLRM_FEE_REMISSION_FEATURE_FLAG, false);
  const { application } = req.session.appeal;
  const hasRemissionOption = appealHasRemissionOption(application);
  const summaryRows = await createSummaryRowsFrom(req);
  const { paymentReference = null } = req.session.appeal;
  let fee: any;
  let appealPaid: boolean;
  const payNow = payNowForApplicationNeeded(req);
  if (paymentsFlag && payNow) {
    fee = getFee(req.session.appeal);
    const paymentDetails = paymentReference ? JSON.parse(await paymentService.getPaymentDetails(req, paymentReference)) : null;
    appealPaid = paymentDetails && paymentDetails.status === 'Success';
  }
  const renderObj: any = {
    summaryRows,
    previousPage: paths.appealStarted.taskList,
    ...(paymentsFlag && payNow) && { fee: fee.calculated_amount },
    ...(paymentsFlag && !appealPaid) && { payNow },
    ...(paymentsFlag && appealPaid) && { appealPaid },
    ...(dlrmFeeRemissionFlag) && { dlrmFeeRemissionFlag },
    ...(hasRemissionOption) && { hasRemissionOption }
  };

  if (error) {
    renderObj['error'] = error;
    renderObj['errorList'] = Object.values(error);
  }

  return renderObj;
}

function postCheckAndSend(updateAppealService: UpdateAppealService, paymentService: PaymentService) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const request = req.body;
    try {
      const validationResult = statementOfTruthValidation(request);
      if (validationResult) {
        return res.render(
          'appeal-application/check-and-send.njk',
          await getCheckAndSendRenderObject(req, res, paymentService, validationResult)
        );
      }
      const { appeal } = req.session;
      const ccdCaseDetails: CcdCaseDetails = await updateAppealService.submitEventToCcd(Events.SUBMIT_APPEAL, appeal, req.idam.userDetails.uid, req.cookies['__auth-token']);
      if (ccdCaseDetails?.status === 422 && ccdCaseDetails?.callbackErrors?.length > 0) {
        const validationErrors: ValidationErrors = {};
        for (let i = 0; i < ccdCaseDetails.callbackErrors.length; i++) {
          const serverClientError = ccdCaseDetails.callbackErrors[i].includes('An error occurred');
          validationErrors['error' + (i + 1)] = createStructuredError('', serverClientError
            ? ccdCaseDetails.callbackErrors[i] : i18n.validationErrors.hoDataNotMatchingOnSubmit);
        }
        return res.render('appeal-application/check-and-send.njk',
          await getCheckAndSendRenderObject(req, res, paymentService, validationErrors));
      }
      const appealUpdated: Appeal = updateAppealService.mapCcdCaseToAppeal(ccdCaseDetails);
      req.session.refreshCasesList = true;
      req.session.appeal = {
        ...req.session.appeal,
        ...appealUpdated
      };
      return res.redirect(paths.appealSubmitted.confirmation);
    } catch (error) {
      next(error);
    }
  };
}

function getPayLater(paymentService: PaymentService, payingImmediately: boolean) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const paymentsFlag = await LaunchDarklyService.getInstance().getVariation(req, FEATURE_FLAGS.CARD_PAYMENTS, false);
      if (!paymentsFlag) return res.redirect(paths.common.overview);
      const fee = getFee(req.session.appeal);
      req.session.payingImmediately = payingImmediately;
      return await paymentService.initiatePayment(req, res, fee);
    } catch (error) {
      next(error);
    }
  };
}

function getFinishPayment(updateAppealService: UpdateAppealService, paymentService: PaymentService) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      let event;
      let redirectUrl;
      const ccdCaseId = req.session.appeal.ccdCaseId;
      const paymentReference = req.session.appeal.paymentReference;
      const serviceRequestReference = req.session.appeal.serviceRequestReference;
      const appealStatus = req.session.appeal.appealStatus;

      req.app.locals.logger.trace(`Finish payment - ccdCaseId: ${ccdCaseId}, paymentReference: ${paymentReference}, urlPaymentId: ${req.params?.paymentId}`, 'Finishing payment');

      const paymentDetails = JSON.parse(await paymentService.getPaymentDetails(req, paymentReference));
      req.app.locals.logger.trace(`Payment details status: ${paymentDetails.status}`, 'Finishing payment');
      req.app.locals.logger.trace(`Payment details: ${JSON.stringify(paymentDetails)}`, 'Finishing payment');

      const dlrmRefundFlag = await LaunchDarklyService.getInstance().getVariation(req, FEATURE_FLAGS.DLRM_REFUND_FEATURE_FLAG, false);

      if (paymentDetails.status === 'Success') {
        const paymentDate = moment(paymentDetails.status_histories.filter(event => event.status === 'Success')[0].date_created).format('D MMM YYYY');
        req.app.locals.logger.trace(`Payment success - payment date: ${paymentDate}`, 'Finishing payment');

        const appeal: Appeal = {
          ...req.session.appeal,
          paymentStatus: 'Paid',
          paymentDate: paymentDate,
          isFeePaymentEnabled: 'Yes',
          application: {
            ...req.session.appeal.application,
            refundConfirmationApplied: false
          }
        };

        if (appealStatus === 'appealStarted') {
          event = Events.SUBMIT_APPEAL;
          redirectUrl = paths.appealSubmitted.confirmation;
        } else {
          event = Events.PAYMENT_APPEAL;
          redirectUrl = paths.common.confirmationPayment;
        }
        req.app.locals.logger.trace(`Using event: ${event.id}, redirect URL: ${redirectUrl}`, 'Finishing payment');

        const appealUpdated: Appeal = await updateAppealService.submitEventRefactored(event, appeal, req.idam.userDetails.uid, req.cookies['__auth-token'], true, dlrmRefundFlag);
        req.app.locals.logger.trace(`Appeal updated successfully, new payment status: ${appealUpdated.paymentStatus}`, 'Finishing payment');

        req.session.refreshCasesList = true;
        req.session.appeal = {
          ...req.session.appeal,
          ...appealUpdated
        };
        req.app.locals.logger.trace(`Redirecting to: ${redirectUrl}`, 'Finishing payment');
        return res.redirect(redirectUrl);
      } else if (paymentDetails.status === 'Initiated') {
        // Payment is still being processed - submit appeal with pending payment status
        req.app.locals.logger.trace('Payment initiated but not yet confirmed - submitting appeal with pending payment status', 'Finishing payment');

        const appeal: Appeal = {
          ...req.session.appeal,
          paymentStatus: 'Payment pending',
          isFeePaymentEnabled: 'Yes',
          application: {
            ...req.session.appeal.application,
            refundConfirmationApplied: false
          }
        };

        if (appealStatus === 'appealStarted') {
          event = Events.PAY_AND_SUBMIT_APPEAL;
          redirectUrl = paths.pendingPayment.confirmation;
        } else {
          // For appeals already submitted, redirect to overview - payment will be updated via callback
          req.app.locals.logger.trace('Appeal already submitted, payment pending - redirecting to overview', 'Finishing payment');
          return res.redirect(paths.common.overview);
        }
        req.app.locals.logger.trace(`Using event: ${event.id}, redirect URL: ${redirectUrl}`, 'Finishing payment');

        const appealUpdated: Appeal = await updateAppealService.submitEventRefactored(event, appeal, req.idam.userDetails.uid, req.cookies['__auth-token'], true, dlrmRefundFlag);
        req.app.locals.logger.trace(`Appeal submitted with pending payment, status: ${appealUpdated.paymentStatus}`, 'Finishing payment');

        req.session.refreshCasesList = true;
        req.session.appeal = {
          ...req.session.appeal,
          ...appealUpdated
        };
        req.app.locals.logger.trace(`Redirecting to: ${redirectUrl}`, 'Finishing payment');
        return res.redirect(redirectUrl);
      } else if (paymentDetails.status === 'Failed') {
        // Payment failed - redirect to overview so user can retry
        req.app.locals.logger.exception(`Payment failed with status: ${paymentDetails.status}`, 'Finishing payment');
        req.app.locals.logger.trace(`Payment failed - full details: ${JSON.stringify(paymentDetails)}`, 'Finishing payment');
        const url = appealStatus === 'appealStarted' ? paths.appealStarted.checkAndSend : paths.common.overview;
        req.app.locals.logger.trace(`Payment failed - redirecting to: ${url}`, 'Finishing payment');
        return res.redirect(url);
      } else {
        // Unknown status - log and redirect to appropriate page
        req.app.locals.logger.exception(`Unexpected payment status: ${paymentDetails.status}`, 'Finishing payment');
        req.app.locals.logger.trace(`Unexpected payment status - full details: ${JSON.stringify(paymentDetails)}`, 'Finishing payment');
        const url = appealStatus === 'appealStarted' ? paths.appealStarted.checkAndSend : paths.common.overview;
        req.app.locals.logger.trace(`Redirecting to: ${url}`, 'Finishing payment');
        return res.redirect(url);
      }
    } catch (error) {
      req.app.locals.logger.exception(`Error in finish payment: ${error}`, 'Finishing payment');
      next(error);
    }
  };
}

function setupCheckAndSendController(middleware: Middleware[], updateAppealService: UpdateAppealService, paymentService: PaymentService): Router {
  const router = Router();
  router.get(paths.appealStarted.checkAndSend, middleware, appealOutOfTimeMiddleware, getCheckAndSend(paymentService));
  router.post(paths.appealStarted.checkAndSend, middleware, postCheckAndSend(updateAppealService, paymentService));
  router.get(paths.common.finishPayment, middleware, getFinishPayment(updateAppealService, paymentService));
  router.get(paths.common.finishPaymentConfirmation, middleware, getFinishPayment(updateAppealService, paymentService));
  router.get(paths.common.payLater, middleware, getPayLater(paymentService, false));
  router.get(paths.common.payImmediately, middleware, getPayLater(paymentService, true));
  return router;
}

export {
  createSummaryRowsFrom,
  setupCheckAndSendController,
  getCheckAndSend,
  getFinishPayment,
  getPayLater,
  postCheckAndSend
};

import { NextFunction, Request, Response, Router } from 'express';
import has from 'lodash/has';
import i18n from '../../../locale/en.json';
import { Events } from '../../data/events';
import { paths } from '../../paths';
import UpdateAppealService from '../../service/update-appeal-service';
import { addSummaryRow, Delimiter } from '../../utils/summary-list';
import { addNonLegalRepStatus, buildSectionObject } from '../../utils/tasks-utils';
import { getRedirectPage } from '../../utils/utils';
import {
  createStructuredError,
  emailValidation,
  isSamePersonValidation,
  nlrAddressValidation,
  nlrNamesValidation,
  nonLegalRepPhoneValidation,
  statementValidation,
  textAreaValidation
} from '../../utils/validations/fields-validations';

function getNonLegalRepTaskStatus(status: ApplicationStatus) {
  const stepOne = buildSectionObject('stepOne', ['provideNlrEmail'], status);
  const stepTwoList = status.isNlrSameAsSponsor ?
    ['isNlrSameAsSponsor', 'provideNlrName', 'provideNlrAddress', 'provideNlrPhone']
    : ['provideNlrName', 'provideNlrAddress', 'provideNlrPhone'];
  const stepTwo = buildSectionObject('stepTwo', stepTwoList, status);
  const stepThree = buildSectionObject('stepThree', ['checkAndSend'], status);
  return [
    stepOne,
    stepTwo,
    stepThree
  ];
}

function getTaskList(req: Request, res: Response, next: NextFunction) {
  try {
    const status: ApplicationStatus = addNonLegalRepStatus(req.session.appeal);
    const statusOverview = getNonLegalRepTaskStatus(status);

    return res.render('non-legal-rep/task-list.njk', {
      pageTitle: i18n.pages.addNonLegalRepresentative.title,
      previousPage: paths.common.overview,
      sections: i18n.pages.addNonLegalRepresentative.sections,
      tasks: i18n.pages.addNonLegalRepresentative.tasks,
      data: statusOverview
    });
  } catch (e) {
    next(e);
  }
}

function getAddAnotherNonLegalRepresentative(req: Request, res: Response, next: NextFunction) {
  try {
    return res.render('non-legal-rep/add-another-non-legal-representative.njk');
  } catch (error) {
    next(error);
  }
}

function postAddAnotherNonLegalRepresentative(updateAppealService: UpdateAppealService) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validation = statementValidation(req.body, i18n.validationErrors.addAnotherNlrAgreement);
      if (validation) {
        return res.render('non-legal-rep/add-another-non-legal-representative.njk', {
          errors: validation,
          errorList: Object.values(validation)
        });
      }
      req.session.appeal.nlrDetails = undefined;
      req.session.appeal.application.isSponsorSameAsNlr = undefined;
      const appealUpdated: Appeal = await updateAppealService.submitEventRefactored(Events.REMOVE_NON_LEGAL_REP,
        req.session.appeal, req.idam.userDetails.uid, req.cookies['__auth-token']);
      req.session.refreshCasesList = true;
      req.session.appeal = {
        ...req.session.appeal,
        ...appealUpdated
      };

      return res.redirect(paths.nonLegalRep.addNonLegalRep);
    } catch (error) {
      next(error);
    }
  };
}

function getInviteToCreateAccount(req: Request, res: Response, next: NextFunction) {
  try {
    return res.render('non-legal-rep/provide-email-create-account.njk', {
      previousPage: paths.nonLegalRep.addNonLegalRep
    });
  } catch (error) {
    next(error);
  }
}

function postInviteToCreateAccount(updateAppealService: UpdateAppealService) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validation = emailValidation(req.body);

      if (validation) {
        return res.render('non-legal-rep/provide-email-create-account.njk', {
          nlrEmail: req.body['email-value'],
          errors: validation,
          errorList: Object.values(validation),
          previousPage: paths.nonLegalRep.addNonLegalRep
        });
      }

      const currentIdamEmail = req.idam.userDetails.sub;
      const appellantContactEmail = req.session.appeal?.application?.contactDetails?.email;
      if (currentIdamEmail === req.body['email-value'] || appellantContactEmail === req.body['email-value']) {
        const structuredError = createStructuredError('email-value', i18n.validationErrors.nlrDetails.nlrEmailCannotBeSameAsAppellant);
        return res.render('non-legal-rep/provide-email-create-account.njk', {
          nlrEmail: req.body['email-value'],
          errors: { 'email-value': structuredError },
          errorList: [structuredError],
          previousPage: paths.nonLegalRep.addNonLegalRep
        });
      }

      const appeal: Appeal = {
        ...req.session.appeal,
        nlrDetails: {
          ...req.session.nlrDetails,
          emailAddress: req.body['email-value'],
        },
        application: {
          ...req.session.appeal.application,
          hasNonLegalRep: 'Yes'
        }
      };

      const appealUpdated: Appeal = await updateAppealService.submitEventRefactored(Events.SEND_INVITE_TO_NON_LEGAL_REP, appeal, req.idam.userDetails.uid, req.cookies['__auth-token']);
      req.session.appeal = {
        ...appeal,
        ...appealUpdated
      };
      return res.redirect(paths.nonLegalRep.inviteToCreateAccountConfirmation);
    } catch (error) {
      next(error);
    }
  };
}

function getInviteToCreateAccountConfirmation(req: Request, res: Response, next: NextFunction) {
  try {
    res.render('templates/confirmation-page.njk', {
      title: i18n.pages.inviteNlrToCreateAccount.confirmation.title,
      whatNextListItems: i18n.pages.inviteNlrToCreateAccount.confirmation.whatNextListItems,
      nlrEmail: req.session.appeal?.nlrDetails?.emailAddress,
      backToAddNlr: true
    });
  } catch (e) {
    next(e);
  }
}

function getSamePerson(req: Request, res: Response, next: NextFunction) {
  try {
    req.session.appeal.application.isEdit = has(req.query, 'edit');
    const application = req.session.appeal.application;
    const isSponsorSameAsNlr = application.isSponsorSameAsNlr;
    return res.render('appeal-application/sponsor-details/is-same-person.njk', {
      question: i18n.pages.isSponsorSameAsNlr.title,
      previousPage: paths.nonLegalRep.addNonLegalRep,
      formAction: paths.nonLegalRep.provideNlrIsSamePerson,
      isSponsorSameAsNlr: isSponsorSameAsNlr
    });
  } catch (error) {
    next(error);
  }
}

function postSamePerson(updateAppealService: UpdateAppealService) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validation = isSamePersonValidation(req.body);

      const application = req.session.appeal.application;

      if (validation) {
        return res.render('appeal-application/sponsor-details/is-same-person.njk', {
          question: i18n.pages.isSponsorSameAsNlr.title,
          previousPage: paths.nonLegalRep.addNonLegalRep,
          isSponsorSameAsNlr: application.isSponsorSameAsNlr,
          formAction: paths.nonLegalRep.provideNlrIsSamePerson,
          errors: validation,
          errorList: Object.values(validation)
        });
      }

      const editingMode: boolean = req.session.appeal.application.isEdit || false;
      const appeal: Appeal = {
        ...req.session.appeal,
        application: {
          ...application,
          isSponsorSameAsNlr: req.body['isSponsorSameAsNlr']
        }
      };
      const appealUpdated: Appeal = await updateAppealService.submitEventRefactored(Events.PROVIDE_NON_LEGAL_REP_DETAILS,
        appeal, req.idam.userDetails.uid, req.cookies['__auth-token']);
      req.session.appeal = {
        ...appeal,
        ...appealUpdated
      };
      const redirectPage = getRedirectPage(editingMode, paths.nonLegalRep.provideNlrDetailsCheckAndSend, false, paths.nonLegalRep.addNonLegalRep);
      return res.redirect(redirectPage);
    } catch (error) {
      next(error);
    }
  };
}

function isSponsorSame(req: Request): boolean {
  return req.session.appeal.application?.hasSponsor === 'Yes' && req.session.appeal.application?.isSponsorSameAsNlr === 'Yes';
}

function getNlrName(req: Request, res: Response, next: NextFunction) {
  try {
    req.session.appeal.application.isEdit = has(req.query, 'edit');
    const isSponsorSameAsNlr = isSponsorSame(req);
    const nlrDetails = req.session?.appeal?.nlrDetails;
    const nlrGivenNames = nlrDetails?.givenNames || (isSponsorSameAsNlr ? req.session.appeal?.application?.sponsorGivenNames : '');
    const nlrFamilyName = nlrDetails?.familyName || (isSponsorSameAsNlr ? req.session.appeal?.application?.sponsorFamilyName : '');
    if (isSponsorSameAsNlr) {
      console.info('Sponsor details copied to NLR - Name:', {
        sponsorGivenNames: req.session.appeal?.application?.sponsorGivenNames,
        sponsorFamilyName: req.session.appeal?.application?.sponsorFamilyName,
        nlrGivenNames,
        nlrFamilyName
      });
    }
    return res.render('appeal-application/non-legal-rep-details/name.njk', {
      formAction: paths.nonLegalRep.provideNlrName,
      nlrGivenNames,
      nlrFamilyName,
      previousPage: paths.nonLegalRep.addNonLegalRep
    });
  } catch (e) {
    next(e);
  }
}

function postNlrName(updateAppealService: UpdateAppealService) {
  return async function (req: Request, res: Response, next: NextFunction) {
    try {
      const validation = nlrNamesValidation(req.body);
      if (validation) {
        return res.render('appeal-application/non-legal-rep-details/name.njk', {
          formAction: paths.nonLegalRep.provideNlrName,
          nlrGivenNames: req.body.nlrGivenNames,
          nlrFamilyName: req.body.nlrFamilyName,
          error: validation,
          errorList: Object.values(validation),
          previousPage: paths.nonLegalRep.addNonLegalRep
        });
      }
      const appeal: Appeal = {
        ...req.session.appeal,
        nlrDetails: {
          ...req.session.appeal.nlrDetails,
          givenNames: req.body.nlrGivenNames,
          familyName: req.body.nlrFamilyName
        },
      };
      const editingMode: boolean = req.session.appeal.application.isEdit || false;
      const appealUpdated: Appeal = await updateAppealService.submitEventRefactored(Events.PROVIDE_NON_LEGAL_REP_DETAILS,
        appeal, req.idam.userDetails.uid, req.cookies['__auth-token']);
      req.session.appeal = {
        ...appeal,
        ...appealUpdated
      };
      const redirectPage = getRedirectPage(editingMode, paths.nonLegalRep.provideNlrDetailsCheckAndSend, false, paths.nonLegalRep.addNonLegalRep);
      return res.redirect(redirectPage);
    } catch (e) {
      next(e);
    }
  };
}

function getNlrAddress(req: Request, res: Response, next: NextFunction) {
  try {
    req.session.appeal.application.isEdit = has(req.query, 'edit');
    const isSponsorSameAsNlr = isSponsorSame(req);
    const renderObj: any = {
      previousPage: paths.nonLegalRep.addNonLegalRep,
      formAction: paths.nonLegalRep.provideNlrAddress,
      pageTitle: i18n.pages.nlrAddress.title
    };
    if (isSponsorSameAsNlr) {
      const sponsorAddress = req.session.appeal?.application?.sponsorAddress;
      const nlrAddressUk = req.session.appeal?.nlrDetails?.addressUk;
      console.info('Sponsor details copied to NLR - Address:', {
        sponsorAddress,
        nlrAddressUk,
        addressUsed: nlrAddressUk || sponsorAddress
      });
      return res.render('appeal-application/non-legal-rep-details/address.njk', {
        ...renderObj,
        address: nlrAddressUk || sponsorAddress
      });
    } else {
      return res.render('templates/textarea-question-page.njk', {
        ...renderObj,
        question: {
          name: 'nlr-address',
          title: i18n.pages.nlrAddress.title,
          description: i18n.pages.nlrAddress.description,
          value: req.session.appeal?.nlrDetails?.address || ''
        }
      });
    }
  } catch (e) {
    next(e);
  }
}

function postNlrAddress(updateAppealService: UpdateAppealService) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const isSponsorSameAsNlr = isSponsorSame(req);
      const validation = isSponsorSameAsNlr ? nlrAddressValidation(req.body)
        : textAreaValidation(req.body['nlr-address'], 'nlr-address', i18n.validationErrors.nlrDetails.address);
      if (validation !== null) {
        const renderObj: any = {
          previousPage: paths.nonLegalRep.addNonLegalRep,
          formAction: paths.nonLegalRep.provideNlrAddress,
          pageTitle: i18n.pages.nlrAddress.title,
          error: validation,
          errorList: Object.values(validation)
        };
        if (isSponsorSameAsNlr) {
          return res.render('appeal-application/non-legal-rep-details/address.njk', {
            ...renderObj,
            address: {
              line1: req.body['address-line-1'],
              line2: req.body['address-line-2'],
              city: req.body['address-town'],
              county: req.body['address-county'],
              postcode: req.body['address-postcode']
            }
          });
        } else {
          return res.render('templates/textarea-question-page.njk', {
            ...renderObj,
            question: {
              name: 'nlr-address',
              title: i18n.pages.nlrAddress.title,
              description: i18n.pages.nlrAddress.description,
              value: req.body['nlr-address'] || ''
            }
          });
        }
      }
      const nlrAddress = isSponsorSameAsNlr ? {
        addressUk: {
          line1: req.body['address-line-1'],
          line2: req.body['address-line-2'],
          city: req.body['address-town'],
          county: req.body['address-county'],
          postcode: req.body['address-postcode']
        }
      } : { address: req.body['nlr-address'] };
      const appeal: Appeal = {
        ...req.session.appeal,
        nlrDetails: {
          ...req.session.appeal.nlrDetails,
          ...nlrAddress
        }
      };
      const editingMode: boolean = req.session.appeal.application.isEdit || false;
      const appealUpdated: Appeal = await updateAppealService.submitEventRefactored(Events.PROVIDE_NON_LEGAL_REP_DETAILS,
        appeal, req.idam.userDetails.uid, req.cookies['__auth-token']);
      req.session.appeal = {
        ...appeal,
        ...appealUpdated
      };
      const redirectPage = getRedirectPage(editingMode, paths.nonLegalRep.provideNlrDetailsCheckAndSend, false, paths.nonLegalRep.addNonLegalRep);
      return res.redirect(redirectPage);
    } catch (e) {
      next(e);
    }
  };
}

function getNlrPhoneNumber(req: Request, res: Response, next: NextFunction) {
  try {
    req.session.appeal.application.isEdit = has(req.query, 'edit');
    const phoneNumber = req.session.appeal?.nlrDetails?.phoneNumber;
    return res.render('appeal-application/non-legal-rep-details/contact-details.njk', {
      title: i18n.pages.nlrPhoneNumber.title,
      hint: i18n.pages.nlrPhoneNumber.hint,
      formAction: paths.nonLegalRep.provideNlrPhoneNumber,
      showEmail: false,
      phoneNumber,
      previousPage: paths.nonLegalRep.addNonLegalRep
    });
  } catch (error) {
    next(error);
  }
}

function postNlrPhoneNumber(updateAppealService: UpdateAppealService) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validation = nonLegalRepPhoneValidation(req.body);
      if (validation) {
        return res.render('appeal-application/non-legal-rep-details/contact-details.njk', {
          title: i18n.pages.nlrPhoneNumber.title,
          hint: i18n.pages.nlrPhoneNumber.hint,
          formAction: paths.nonLegalRep.provideNlrPhoneNumber,
          showEmail: false,
          phoneNumber: req.body['phoneNumber'],
          errors: validation,
          errorList: Object.values(validation),
          previousPage: paths.nonLegalRep.addNonLegalRep
        });
      }

      const appellantPhone = req.session.appeal?.application?.contactDetails?.phone;
      if (appellantPhone === req.body['phoneNumber']) {
        const structuredError = createStructuredError('phoneNumber', i18n.validationErrors.nlrDetails.nlrPhoneCannotBeSameAsAppellant);
        return res.render('appeal-application/non-legal-rep-details/contact-details.njk', {
          title: i18n.pages.nlrPhoneNumber.title,
          hint: i18n.pages.nlrPhoneNumber.hint,
          formAction: paths.nonLegalRep.provideNlrPhoneNumber,
          showEmail: false,
          phoneNumber: req.body['phoneNumber'],
          previousPage: paths.nonLegalRep.addNonLegalRep,
          errors: { 'phoneNumber': structuredError },
          errorList: [structuredError]
        });
      }

      const appeal: Appeal = {
        ...req.session.appeal,
        nlrDetails: {
          ...req.session.appeal.nlrDetails,
          phoneNumber: req.body['phoneNumber']
        }
      };
      const editingMode: boolean = req.session.appeal.application.isEdit || false;
      const appealUpdated: Appeal = await updateAppealService.submitEventRefactored(Events.PROVIDE_NON_LEGAL_REP_DETAILS,
        appeal, req.idam.userDetails.uid, req.cookies['__auth-token']);
      req.session.appeal = {
        ...appeal,
        ...appealUpdated
      };
      const redirectPage = getRedirectPage(editingMode, paths.nonLegalRep.provideNlrDetailsCheckAndSend, false, paths.nonLegalRep.addNonLegalRep);
      return res.redirect(redirectPage);
    } catch (error) {
      next(error);
    }
  };
}

function getSummaryRows(req: Request) {
  const editParameter = '?edit';
  const nlrDetails: NlrDetails = req.session.appeal.nlrDetails;
  const isSponsorSameAsNlr = isSponsorSame(req);
  const nlrAddressUk = nlrDetails.addressUk ? Object.values(nlrDetails.addressUk) : [];
  const nlrAddress: string = nlrDetails.address;
  const hasSponsor: boolean = req.session.appeal?.application?.hasSponsor == 'Yes';
  const nlrAddressValues = isSponsorSameAsNlr ? [...nlrAddressUk] : nlrAddress?.split('\n') || [];
  const summaryRows: SummaryRow[] = [
    addSummaryRow(i18n.pages.checkYourAnswers.rowTitles.nonLegalRepEmail,
      [nlrDetails.emailAddress]),
    addSummaryRow(i18n.pages.checkYourAnswers.rowTitles.nonLegalRepName,
      [nlrDetails.givenNames, nlrDetails.familyName], paths.nonLegalRep.provideNlrName + editParameter, Delimiter.SPACE),
    addSummaryRow(i18n.pages.checkYourAnswers.rowTitles.nonLegalRepAddress,
      nlrAddressValues, paths.nonLegalRep.provideNlrAddress + editParameter, Delimiter.BREAK_LINE),
    addSummaryRow(i18n.pages.checkYourAnswers.rowTitles.nonLegalRepPhone,
      [nlrDetails.phoneNumber], paths.nonLegalRep.provideNlrPhoneNumber + editParameter)];
  if (hasSponsor) {
    summaryRows.push(addSummaryRow(i18n.pages.checkYourAnswers.rowTitles.isSponsorSameAsNlr,
      [req.session.appeal?.application?.isSponsorSameAsNlr], paths.nonLegalRep.provideNlrIsSamePerson + editParameter));
  }
  return summaryRows;
}

function getCheckAndSend(req: Request, res: Response, next: NextFunction) {
  try {
    return res.render('templates/check-and-send.njk', {
      pageTitle: i18n.pages.addNonLegalRepresentative.title,
      formAction: paths.nonLegalRep.provideNlrDetailsCheckAndSend,
      previousPage: paths.nonLegalRep.addNonLegalRep,
      summaryLists: [{ summaryRows: getSummaryRows(req) }],
      buttonText: i18n.pages.addNonLegalRepresentative.cyaButton,
      noSaveForLater: true
    });
  } catch (e) {
    next(e);
  }
}

function postCheckAndSend(updateAppealService: UpdateAppealService) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const nlrDetails = req.session.appeal?.nlrDetails;
      const isSponsorSameAsNlr = isSponsorSame(req);
      const address = nlrDetails?.address;
      const addressUk = nlrDetails?.addressUk;

      console.info('PostCheckAndSend - Sponsor details:', {
        isSponsorSameAsNlr,
        hasSponsor: req.session.appeal?.application?.hasSponsor,
        sponsorGivenNames: req.session.appeal?.application?.sponsorGivenNames,
        sponsorFamilyName: req.session.appeal?.application?.sponsorFamilyName,
        sponsorAddress: req.session.appeal?.application?.sponsorAddress,
        nlrDetails: {
          givenNames: nlrDetails?.givenNames,
          familyName: nlrDetails?.familyName,
          emailAddress: nlrDetails?.emailAddress,
          phoneNumber: nlrDetails?.phoneNumber,
          address: nlrDetails?.address,
          addressUk: nlrDetails?.addressUk
        }
      });

      const baseValid =
        !!nlrDetails.emailAddress &&
        !!nlrDetails?.givenNames &&
        !!nlrDetails?.familyName &&
        !!nlrDetails?.phoneNumber;

      const addressValid = isSponsorSameAsNlr ? !!addressUk?.line1 && !!addressUk?.city && !!addressUk?.postcode
        : !!address;

      if (baseValid && addressValid) {
        const midEventData = updateAppealService.mapToCCDCaseNlrDetails(req.session.appeal, {});
        const midEventErrors = await updateAppealService.validateMidEvent(Events.SEND_PIP_TO_NON_LEGAL_REP,
          'sendPipToNonLegalRepsendPipToNonLegalRep', req.session.appeal, midEventData, req.idam.userDetails.uid,
          req.cookies['__auth-token']);
        if (midEventErrors?.length > 0) {
          const error = createStructuredError('inviteJoinAppeal', i18n.pages.addNonLegalRepresentative.userNotExistsError);
          return res.render('templates/check-and-send.njk', {
            pageTitle: i18n.pages.addNonLegalRepresentative.title,
            formAction: paths.nonLegalRep.provideNlrDetailsCheckAndSend,
            previousPage: paths.nonLegalRep.addNonLegalRep,
            summaryLists: [{ summaryRows: getSummaryRows(req) }],
            buttonText: i18n.pages.addNonLegalRepresentative.cyaButton,
            noSaveForLater: true,
            errorList: [error]
          });
        }

        const appealUpdated: Appeal = await updateAppealService.submitEventRefactored(Events.SEND_PIP_TO_NON_LEGAL_REP,
          req.session.appeal, req.idam.userDetails.uid, req.cookies['__auth-token']);
        req.session.appeal = {
          ...req.session.appeal,
          ...appealUpdated
        };

        return res.redirect(paths.nonLegalRep.inviteToJoinAppealConfirmation);
      } else {
        const validationErrors = {};

        const fields: { key: string, value: string | Address }[] = [
          { key: 'emailAddress', value: nlrDetails.emailAddress },
          { key: 'givenNames', value: nlrDetails.givenNames },
          { key: 'familyName', value: nlrDetails.familyName },
          { key: 'phoneNumber', value: nlrDetails.phoneNumber }
        ];
        if (isSponsorSameAsNlr) {
          fields.push(
            { key: 'address', value: nlrDetails.addressUk },
            { key: 'addressLine1', value: nlrDetails.addressUk?.line1 },
            { key: 'addressTownCity', value: nlrDetails.addressUk?.city },
            { key: 'addressPostcode', value: nlrDetails.addressUk?.postcode });
        } else {
          fields.push({ key: 'address', value: nlrDetails.address },);
        }

        fields.forEach(({ key, value }) => {
          if (!value) {
            validationErrors[key] = createStructuredError(
              key,
              i18n.validationErrors.nlrDetails[key]
            );
          }
        });

        return res.render('templates/check-and-send.njk', {
          pageTitle: i18n.pages.addNonLegalRepresentative.title,
          formAction: paths.nonLegalRep.provideNlrDetailsCheckAndSend,
          previousPage: paths.nonLegalRep.addNonLegalRep,
          summaryLists: [{ summaryRows: getSummaryRows(req) }],
          buttonText: i18n.pages.addNonLegalRepresentative.cyaButton,
          errorList: Object.values(validationErrors),
          noSaveForLater: true
        });
      }
    } catch (e) {
      next(e);
    }
  };
}

function getInviteToJoinAppealConfirmation(req: Request, res: Response, next: NextFunction) {
  try {
    res.render('templates/confirmation-page.njk', {
      title: i18n.pages.inviteNlrToJoinAppeal.confirmation.title,
      whatNextListItems: i18n.pages.inviteNlrToJoinAppeal.confirmation.whatNextListItems,
      nlrEmail: req.session.appeal?.nlrDetails?.emailAddress
    });
  } catch (e) {
    next(e);
  }
}

function setupNonLegalRepresentativeControllers(middleware: Middleware[], updateAppealService: UpdateAppealService,): Router {
  const router = Router();
  router.get(paths.nonLegalRep.addNonLegalRep, middleware, getTaskList);
  router.get(paths.nonLegalRep.inviteToCreateAccount, middleware, getInviteToCreateAccount);
  router.post(paths.nonLegalRep.inviteToCreateAccount, middleware, postInviteToCreateAccount(updateAppealService));
  router.get(paths.nonLegalRep.inviteToCreateAccountConfirmation, middleware, getInviteToCreateAccountConfirmation);
  router.get(paths.nonLegalRep.provideNlrName, middleware, getNlrName);
  router.post(paths.nonLegalRep.provideNlrName, middleware, postNlrName(updateAppealService));
  router.get(paths.nonLegalRep.provideNlrAddress, middleware, getNlrAddress);
  router.post(paths.nonLegalRep.provideNlrAddress, middleware, postNlrAddress(updateAppealService));
  router.get(paths.nonLegalRep.provideNlrPhoneNumber, middleware, getNlrPhoneNumber);
  router.post(paths.nonLegalRep.provideNlrPhoneNumber, middleware, postNlrPhoneNumber(updateAppealService));
  router.get(paths.nonLegalRep.provideNlrIsSamePerson, middleware, getSamePerson);
  router.post(paths.nonLegalRep.provideNlrIsSamePerson, middleware, postSamePerson(updateAppealService));
  router.get(paths.nonLegalRep.provideNlrDetailsCheckAndSend, middleware, getCheckAndSend);
  router.post(paths.nonLegalRep.provideNlrDetailsCheckAndSend, middleware, postCheckAndSend(updateAppealService));
  router.get(paths.nonLegalRep.inviteToJoinAppealConfirmation, middleware, getInviteToJoinAppealConfirmation);
  router.get(paths.nonLegalRep.addAnotherNonLegalRep, middleware, getAddAnotherNonLegalRepresentative);
  router.post(paths.nonLegalRep.addAnotherNonLegalRep, middleware, postAddAnotherNonLegalRepresentative(updateAppealService));

  return router;
}

export {
  getTaskList,
  getInviteToCreateAccount,
  postInviteToCreateAccount,
  getInviteToCreateAccountConfirmation,
  getNlrName,
  postNlrName,
  getNlrAddress,
  postNlrAddress,
  getNlrPhoneNumber,
  postNlrPhoneNumber,
  getSamePerson,
  postSamePerson,
  getCheckAndSend,
  postCheckAndSend,
  getInviteToJoinAppealConfirmation,
  getAddAnotherNonLegalRepresentative,
  postAddAnotherNonLegalRepresentative,
  setupNonLegalRepresentativeControllers
};

import { NextFunction, Request, Response, Router } from 'express';
import _ from 'lodash';
import i18n from '../../../locale/en.json';
import { Events } from '../../data/events';
import { paths } from '../../paths';
import UpdateAppealService from '../../service/update-appeal-service';
import { shouldValidateWhenSaveForLater } from '../../utils/save-for-later-utils';
import { getConditionalRedirectUrl } from '../../utils/url-utils';
import { getRedirectPage, getValidQuestionNr, hasPendingTimeExtension, nowIsoDate } from '../../utils/utils';
import { textAreaValidation } from '../../utils/validations/fields-validations';

function getClarifyingQuestionPage(req: Request, res: Response, next: NextFunction) {
  try {
    req.session.appeal.application.isEdit = _.has(req.query, 'edit');
    const questionOrder = parseInt(req.params.id, 10) - 1;
    res.render('clarifying-questions/question-page.njk', {
      previousPage: paths.awaitingClarifyingQuestionsAnswers.questionsList,
      pendingTimeExtension: hasPendingTimeExtension(req.session.appeal),
      question: {
        ...req.session.appeal.draftClarifyingQuestionsAnswers[questionOrder],
        orderNo: req.params.id
      }
    });
  } catch (error) {
    next(error);
  }
}

function postClarifyingQuestionPage(updateAppealService: UpdateAppealService) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const questionNumber = getValidQuestionNr(req);
      if (questionNumber === null) {
        return res.redirect(paths.awaitingClarifyingQuestionsAnswers.questionsList);
      }
      const questionId = String(questionNumber);
      if (!shouldValidateWhenSaveForLater(req.body, 'answer','saveForLater')) {
        return getConditionalRedirectUrl(req, res, paths.common.overview + '?saved');
      }
      const questionOrder = questionNumber - 1;
      const questions = [ ...req.session.appeal.draftClarifyingQuestionsAnswers ];
      const validationError = textAreaValidation(req.body['answer'], 'answer', i18n.validationErrors.clarifyingQuestions.emptyAnswer);
      if (validationError) {
        return res.render('clarifying-questions/question-page.njk', {
          previousPage: paths.awaitingClarifyingQuestionsAnswers.questionsList,
          question: {
            ...questions[questionOrder],
            orderNo: questionId
          },
          errors: validationError,
          errorList: Object.values(validationError)
        });
      }
      const updatedQuestions = questions.map((question, index) => {
        if (questionOrder !== index) return question;
        return {
          ...question,
          value: {
            ...question.value,
            answer: req.body['answer'],
            dateResponded: nowIsoDate()
          }
        };
      });
      const editingMode: boolean  = req.session.appeal.application.isEdit || false;
      const appeal: Appeal = {
        ...req.session.appeal,
        draftClarifyingQuestionsAnswers: updatedQuestions
      };
      const appealUpdated: Appeal = await updateAppealService.submitEventRefactored(Events.EDIT_CLARIFYING_QUESTION_ANSWERS, appeal, req.idam.userDetails.uid, req.cookies['__auth-token']);
      req.session.refreshCasesList = true;
      req.session.appeal = {
        ...req.session.appeal,
        ...appealUpdated
      };
      if (req.body.saveAndAskMoreTime) {
        req.session.appeal.application.saveAndAskForTime = true;
        return res.redirect(paths.common.askForMoreTimeReason);
      }
      const redirectPage = getRedirectPage(
        editingMode,
        paths.awaitingClarifyingQuestionsAnswers.checkAndSend,
        req.body.saveForLater,
        paths.awaitingClarifyingQuestionsAnswers.supportingEvidenceQuestion.replace(':id', questionId)
      );
      return res.redirect(redirectPage);
    } catch (error) {
      next(error);
    }
  };
}

function setupClarifyingQuestionPageController(middleware: Middleware[], updateAppealService: UpdateAppealService): Router {
  const router = Router();
  router.get(`${paths.awaitingClarifyingQuestionsAnswers.question}`, middleware, getClarifyingQuestionPage);
  router.post(`${paths.awaitingClarifyingQuestionsAnswers.question}`, middleware, postClarifyingQuestionPage(updateAppealService));
  return router;
}

export {
  getClarifyingQuestionPage,
  postClarifyingQuestionPage,
  setupClarifyingQuestionPageController
};

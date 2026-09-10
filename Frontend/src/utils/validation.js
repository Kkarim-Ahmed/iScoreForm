export const TITLE_MAX = 120;
export const DESCRIPTION_MAX = 500;

const isBlank = (value) => !value || !value.trim();

export function validateQuestionnaire({ title, description, questions }, t) {
  const errors = { questions: {} };

  if (isBlank(title)) {
    errors.title = t('validation.titleRequired');
  } else if (title.trim().length > TITLE_MAX) {
    errors.title = t('validation.tooLong', { max: TITLE_MAX });
  }

  if (description && description.trim().length > DESCRIPTION_MAX) {
    errors.description = t('validation.tooLong', { max: DESCRIPTION_MAX });
  }

  questions.forEach((question, index) => {
    const questionErrors = { options: {} };

    if (isBlank(question.text)) {
      questionErrors.text = t('validation.questionTextRequired');
    }

    if (question.type === 'multipleChoice' || question.type === 'checkbox') {
      const filled = question.options.filter((option) => !isBlank(option.value));
      if (filled.length < 1) {
        questionErrors.optionsList = t('validation.minOptions') || 'Add at least one choice.';
      }

      // Answers are matched by option TEXT, not position — two options with
      // the same wording are the same answer, so selecting one can show the
      // other as checked instead.
      const valueCounts = new Map();
      question.options.forEach((option) => {
        if (isBlank(option.value)) return;
        const key = option.value.trim();
        valueCounts.set(key, (valueCounts.get(key) || 0) + 1);
      });

      question.options.forEach((option) => {
        if (isBlank(option.value)) {
          questionErrors.options[option.id] = t('validation.optionRequired');
        } else if (valueCounts.get(option.value.trim()) > 1) {
          questionErrors.options[option.id] = t('validation.duplicateOption');
        }
      });
    }

    if (question.showIf) {
      const sourceIndex = questions.findIndex((candidate) => candidate.key === question.showIf.questionKey);
      const source = sourceIndex !== -1 ? questions[sourceIndex] : null;

      if (!source || sourceIndex >= index) {
        questionErrors.showIf = t('validation.showIfSourceMissing');
      } else if (source.type !== 'multipleChoice') {
        questionErrors.showIf = t('validation.showIfSourceNotMultipleChoice');
      } else if ((source.pageNumber || 1) > (question.pageNumber || 1)) {
        questionErrors.showIf = t('validation.showIfSourceLaterPage');
      } else if (!Array.isArray(question.showIf.values) || question.showIf.values.length === 0) {
        questionErrors.showIf = t('validation.showIfValuesRequired');
      } else {
        const sourceOptionValues = source.options
          .map((option) => option.value.trim())
          .filter(Boolean);
        const hasInvalidValue = question.showIf.values.some((value) => !sourceOptionValues.includes(value));
        if (hasInvalidValue) {
          questionErrors.showIf = t('validation.showIfValueInvalid');
        }
      }
    }

    if (
      questionErrors.text ||
      questionErrors.optionsList ||
      questionErrors.showIf ||
      Object.keys(questionErrors.options).length
    ) {
      errors.questions[question.id] = questionErrors;
    }
  });

  if (!Object.keys(errors.questions).length) {
    delete errors.questions;
  }

  return errors;
}

export function validatePrizeDraw(
  { title, description, prizeDetails, entryMethod, questionnaireId, winnerCount, startDate, endDate },
  t,
) {
  const errors = {};

  if (isBlank(title)) {
    errors.title = t('validation.titleRequired');
  } else if (title.trim().length > TITLE_MAX) {
    errors.title = t('validation.tooLong', { max: TITLE_MAX });
  }

  if (description && description.trim().length > DESCRIPTION_MAX) {
    errors.description = t('validation.tooLong', { max: DESCRIPTION_MAX });
  }

  if (isBlank(prizeDetails)) {
    errors.prizeDetails = t('validation.prizeDetailsRequired');
  }

  const winners = Number(winnerCount);
  if (!Number.isInteger(winners) || winners < 1) {
    errors.winnerCount = t('validation.winnerCountRange');
  }

  if (entryMethod === 'questionnaire' && isBlank(questionnaireId)) {
    errors.questionnaireId = t('validation.questionnaireRequired');
  }

  if (isBlank(startDate)) {
    errors.startDate = t('validation.startDateRequired');
  }

  if (isBlank(endDate)) {
    errors.endDate = t('validation.endDateRequired');
  } else if (startDate && endDate <= startDate) {
    errors.endDate = t('validation.endDateBeforeStart');
  }

  return errors;
}

export const hasErrors = (errors) => Object.keys(errors).length > 0;

import { Router } from 'express';
import { addQuestion, updateQuestion, deleteQuestion, getQuestionPhoto } from '../controllers/question.controller';
import { authenticateHost } from '../middleware/auth.middleware';

const router = Router();

// Public: phones load it in an <img>, which cannot send a token.
router.get('/:id/photo', getQuestionPhoto);

router.use(authenticateHost);

router.post('/', addQuestion);
router.put('/:id', updateQuestion);
router.delete('/:id', deleteQuestion);

export default router;

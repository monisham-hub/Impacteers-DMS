import { handleAssistant } from '../../api/assistant.mjs';

export default request => handleAssistant(request);
export const config = { path: '/api/assistant' };

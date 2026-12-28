/** The admin's LINE official account: questions, promotions and turning packages on. */
export const LINE_ID = "@890asoie";
const id = encodeURIComponent(LINE_ID);
export const LINE_URL = `https://line.me/R/ti/p/${id}`;
/** Opens the chat with the text typed in, not sent. Only the LINE app on a phone supports it. */
export const lineMessage = (text: string) => `https://line.me/R/oaMessage/${id}/?${encodeURIComponent(text)}`;

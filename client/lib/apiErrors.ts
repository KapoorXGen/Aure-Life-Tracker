export const reportApiFailure = (
  operation: string,
  error: unknown,
  userMessage: string,
) => {
  console.error(`[API] ${operation}`, error);
  return userMessage;
};

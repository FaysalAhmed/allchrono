import '@testing-library/jest-dom';

const originalConsoleError = console.error;
console.error = (...args: unknown[]) => {
  const message = typeof args[0] === 'string' ? args[0] : '';
  if (message.includes('not wrapped in act(')) return;
  originalConsoleError(...args);
};

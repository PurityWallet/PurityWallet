// Stand-in for @bitcoinpurity/pwc-provider-rn, whose native player cannot load under Jest. The error classes mirror
// the package's; Provider and RemoteServer are mocks each test configures.
class PwcError extends Error {
  constructor(code, message, details, retryable) {
    super(message);
    this.name = 'PwcError';
    this.code = code;
    this.details = details;
    this.retryable = retryable;
  }
}

class RemoteError extends Error {
  constructor(kind, message) {
    super(message);
    this.name = 'RemoteError';
    this.kind = kind;
  }
}

class StateError extends Error {
  constructor(kind, message) {
    super(message);
    this.name = 'StateError';
    this.kind = kind;
  }
}

module.exports = {
  PwcError,
  RemoteError,
  StateError,
  Provider: { create: jest.fn() },
  RemoteServer: { start: jest.fn() },
};

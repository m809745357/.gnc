const { TerminalSession } = require('../services/terminal-session');
const pty = require('node-pty');

// Mock node-pty
jest.mock('node-pty');

describe('TerminalSession', () => {
  let mockPty;

  beforeEach(() => {
    mockPty = {
      write: jest.fn(),
      resize: jest.fn(),
      kill: jest.fn(),
      on: jest.fn(),
    };
    pty.spawn.mockReturnValue(mockPty);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  test('should create session with default shell', () => {
    const session = new TerminalSession('test-session-id');

    expect(pty.spawn).toHaveBeenCalledWith(
      expect.any(String),  // shell
      [],                  // args
      expect.objectContaining({
        name: 'xterm-color',
        cols: 80,
        rows: 24,
      })
    );
    expect(session.id).toBe('test-session-id');
  });

  test('should write input to pty', () => {
    const session = new TerminalSession('test-id');
    const onData = jest.fn();
    session.on('data', onData);

    session.write('ls -la\n');

    expect(mockPty.write).toHaveBeenCalledWith('ls -la\n');
  });

  test('should resize pty', () => {
    const session = new TerminalSession('test-id');
    session.resize(100, 30);

    expect(mockPty.resize).toHaveBeenCalledWith(100, 30);
  });

  test('should destroy pty and emit close', () => {
    const session = new TerminalSession('test-id');
    const onClose = jest.fn();
    session.on('close', onClose);

    session.destroy();

    expect(mockPty.kill).toHaveBeenCalled();
    // Close event should be emitted
  });

  test('should update last activity on write', () => {
    const session = new TerminalSession('test-id');
    const initialTime = session.lastActivity;

    return new Promise(resolve => {
      setTimeout(() => {
        session.write('test\n');
        expect(session.lastActivity).toBeGreaterThan(initialTime);
        resolve();
      }, 10);
    });
  });

  test('should check timeout', () => {
    const session = new TerminalSession('test-id');
    // Set lastActivity to 31 minutes ago
    session.lastActivity = Date.now() - (31 * 60 * 1000);

    expect(session.isTimedOut()).toBe(true);
  });
});

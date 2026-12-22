import { EventBus, deepClone } from './utils.js';

export class HistoryManager extends EventBus {
  constructor({ limit = 100 } = {}) {
    super();
    this.limit = Math.max(1, limit);
    this.undoStack = [];
    this.redoStack = [];
  }

  push(command) {
    this.undoStack.push(command);
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack.length = 0;
    this.emit('change', this.state());
  }

  undo() {
    const command = this.undoStack.pop();
    if (!command) return false;
    this.redoStack.push(command);
    this.emit('change', this.state());
    return command;
  }

  redo() {
    const command = this.redoStack.pop();
    if (!command) return false;
    this.undoStack.push(command);
    this.emit('change', this.state());
    return command;
  }

  clear() { this.undoStack.length = 0; this.redoStack.length = 0; this.emit('change', this.state()); }
  state() { return { canUndo: this.undoStack.length > 0, canRedo: this.redoStack.length > 0, undoDepth: this.undoStack.length, redoDepth: this.redoStack.length }; }
}

export class CommandManager extends EventBus {
  constructor(target, options = {}) {
    super();
    this.target = target;
    this.history = options.history ?? new HistoryManager(options);
    this.history.on('change', state => this.emit('history', state));
    this._transaction = null;
  }

  execute(command) {
    const normalized = normalizeCommand(command);
    try {
      normalized.do(this.target);
    } catch (error) {
      if (typeof normalized.rollback === 'function') normalized.rollback(this.target, error);
      throw error;
    }
    if (this._transaction) this._transaction.commands.push(normalized);
    else this.history.push(normalized);
    this.emit('execute', normalized);
    return normalized;
  }

  undo() {
    const command = this.history.undo();
    if (!command) return false;
    command.undo(this.target);
    this.emit('undo', command);
    return true;
  }

  redo() {
    const command = this.history.redo();
    if (!command) return false;
    command.do(this.target);
    this.emit('redo', command);
    return true;
  }

  begin(label = 'Transaction') {
    if (this._transaction) throw new Error('A command transaction is already open');
    this._transaction = { label, commands: [] };
    return this._transaction;
  }

  commit() {
    if (!this._transaction) return false;
    const transaction = this._transaction;
    this._transaction = null;
    if (!transaction.commands.length) return false;
    this.history.push({
      label: transaction.label,
      do: target => transaction.commands.forEach(command => command.do(target)),
      undo: target => [...transaction.commands].reverse().forEach(command => command.undo(target))
    });
    this.emit('commit', transaction);
    return true;
  }

  rollback() {
    if (!this._transaction) return false;
    const transaction = this._transaction;
    this._transaction = null;
    [...transaction.commands].reverse().forEach(command => command.undo(this.target));
    return true;
  }

  canUndo() { return this.history.state().canUndo; }
  canRedo() { return this.history.state().canRedo; }
}

export function normalizeCommand(command) {
  if (!command || typeof command.do !== 'function' || typeof command.undo !== 'function') throw new TypeError('Command requires do and undo functions');
  return { label: command.label ?? 'Command', do: command.do, undo: command.undo, rollback: command.rollback };
}

export function snapshotCommand(target, apply, label = 'Document change') {
  const before = deepClone(target.toJSON());
  apply(target);
  const after = deepClone(target.toJSON());
  return {
    label,
    do: value => restoreTarget(value, after),
    undo: value => restoreTarget(value, before)
  };
}

function restoreTarget(target, snapshot) {
  const replacement = target.constructor.fromJSON(snapshot);
  for (const key of Object.keys(target)) {
    if (key.startsWith('_')) continue;
    delete target[key];
  }
  Object.assign(target, replacement);
  target.emit?.('change', { type: 'restore' });
}


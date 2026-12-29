import { describe, expect, it } from 'vitest';
import { afterReplyChange } from './replyBox';

const closed = (text: string) => ({ text, editing: false, changed: false });
const editing = (text: string) => ({ text, editing: true, changed: false });

describe('the reply box when the saved reply changes', () => {
  it('follows the saved reply when nothing was typed', () => {
    expect(afterReplyChange(closed('Old'), 'Old', 'New', false)).toEqual(closed('New'));
    expect(afterReplyChange(closed('Old'), 'Old', '', false)).toEqual(closed(''));
  });

  it('keeps what the person typed', () => {
    expect(afterReplyChange(closed('My words'), 'AI draft', 'Another draft', false)).toEqual(
      closed('My words'),
    );
  });

  it('stays open for typing when someone answers on Google meanwhile', () => {
    expect(afterReplyChange(closed('My words'), 'AI draft', 'Answered there', true)).toEqual({
      text: 'My words',
      editing: true,
      changed: true,
    });
  });

  it('locks again once what was typed is what got posted', () => {
    expect(afterReplyChange(closed('My words'), 'AI draft', 'My words', true)).toEqual(
      closed('My words'),
    );
  });

  it('keeps an open edit open when Google approves the reply', () => {
    expect(afterReplyChange(editing('Posted'), 'Posted', 'Posted', true)).toEqual(
      editing('Posted'),
    );
  });

  it('keeps words typed over a reply that then left Google, as a draft', () => {
    expect(afterReplyChange(editing('New words'), 'Posted', '', false)).toEqual(
      closed('New words'),
    );
  });

  it('closes an open edit when the reply is no longer on Google', () => {
    expect(afterReplyChange(editing('Posted'), 'Posted', '', false)).toEqual(closed(''));
  });

  it('goes on saying the reply on Google changed when Google then approves it', () => {
    const told = afterReplyChange(editing('My words'), 'Posted', 'Changed there', true);
    expect(told.changed).toBe(true);
    expect(afterReplyChange(told, 'Changed there', 'Changed there', true)).toEqual(told);
  });

  it('says nothing of the kind when only the approval of their own reply came in', () => {
    expect(afterReplyChange(editing('My words'), 'Posted', 'Posted', true).changed).toBe(false);
  });

  it('stops saying it once that reply has left Google, or is what they typed', () => {
    const told = { text: 'My words', editing: true, changed: true };
    expect(afterReplyChange(told, 'Changed there', '', false).changed).toBe(false);
    expect(afterReplyChange(told, 'Changed there', 'My words', true).changed).toBe(false);
  });
});

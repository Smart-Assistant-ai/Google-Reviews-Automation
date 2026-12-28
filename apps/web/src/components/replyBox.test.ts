import { describe, expect, it } from 'vitest';
import { afterReplyChange } from './replyBox';

const closed = (text: string) => ({ text, editing: false });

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
    });
  });

  it('locks again once what was typed is what got posted', () => {
    expect(afterReplyChange(closed('My words'), 'AI draft', 'My words', true)).toEqual(
      closed('My words'),
    );
  });

  it('keeps an open edit open when Google approves the reply', () => {
    const editing = { text: 'Posted', editing: true };
    expect(afterReplyChange(editing, 'Posted', 'Posted', true)).toEqual(editing);
  });

  it('keeps words typed over a reply that then left Google, as a draft', () => {
    expect(afterReplyChange({ text: 'New words', editing: true }, 'Posted', '', false)).toEqual(
      closed('New words'),
    );
  });

  it('closes an open edit when the reply is no longer on Google', () => {
    expect(afterReplyChange({ text: 'Posted', editing: true }, 'Posted', '', false)).toEqual(
      closed(''),
    );
  });
});

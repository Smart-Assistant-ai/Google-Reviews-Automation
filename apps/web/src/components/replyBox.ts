// What the reply box does when the saved reply changes under it. That can happen at any moment: a
// draft finishes, a colleague saves one, or someone answers on Google. Words the person has typed
// and not saved are never thrown away for it.

export interface ReplyBox {
  text: string;
  // Changing a reply that is already on Google.
  editing: boolean;
  // That reply was changed on Google while they were typing, and they haven't dealt with it yet.
  changed: boolean;
}

export function afterReplyChange(
  box: ReplyBox,
  // The saved text the box started from, and the saved text now.
  before: string,
  now: string,
  // Whether the reply is now on Google, where the box is locked unless it is being edited.
  onGoogle: boolean,
): ReplyBox {
  const typed = box.text !== before && box.text !== now;
  // Google approving it afterwards doesn't settle that, so it stays said until they choose.
  if (typed)
    return {
      text: box.text,
      editing: onGoogle,
      changed: onGoogle && (box.changed || before !== now),
    };
  return { text: now, editing: box.editing && onGoogle, changed: false };
}

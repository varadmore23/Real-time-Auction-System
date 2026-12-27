import { App, Input } from 'antd';
import React, { useCallback } from 'react';

/** Runs an admin action and says how it went. @returns whether it worked */
export function useAct() {
  const { message, modal } = App.useApp();
  const act = useCallback(async (action, done) => {
    try {
      await action();
      if (done) message.success(done);
      return true;
    } catch (error) {
      message.error(error.message, 5);
      return false;
    }
  }, [message]);

  /** Confirms first, asking for a note. The note is required, since the person affected reads it. */
  const ask = useCallback(({ title, content, placeholder, okText, danger, onOk }) => {
    let note = '';
    modal.confirm({
      title, okText, okButtonProps: { danger },
      content: <><p style={{ marginBottom: 12 }}>{content}</p><Input.TextArea rows={3} autoFocus aria-label={placeholder} placeholder={placeholder} onChange={(event) => { note = event.target.value; }} /></>,
      onOk: async () => {
        if (!note.trim()) {
          message.warning('Add a short reason first.');
          throw new Error('A reason is required');
        }
        if (!(await onOk(note.trim()))) throw new Error('Failed');
      },
    });
  }, [message, modal]);

  return { act, ask, modal };
}

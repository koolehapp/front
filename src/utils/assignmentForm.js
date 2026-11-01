export const localDeadline = (value) => {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export const assignmentPayload = (form, task = null) => {
  const payload = { title: form.title.trim(), description: form.description || '' };
  if (!task || form.ends_at !== localDeadline(task.ends_at)) {
    payload.ends_at = form.ends_at ? new Date(form.ends_at).toISOString() : null;
  }
  if (!task) payload.group = form.group;
  return payload;
};

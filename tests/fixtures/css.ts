export const STATUS_TAG_CSS = `.status-tag {
  background: #0047ff;
  color: white;
  font-weight: bold;
  padding: 2px 4px;
}`;

export const DUE_DATE_CSS = `.due-date {
  color: #00c853;
  text-decoration: underline;
}`;

export const ASSIGNED_USER_CSS = `.assigned-user {
  background: #ff1744;
  color: yellow;
  border-radius: 6px;
}`;

export const TEST_CSS = [STATUS_TAG_CSS, DUE_DATE_CSS, ASSIGNED_USER_CSS].join("\n\n");

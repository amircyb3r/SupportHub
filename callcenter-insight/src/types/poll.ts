export type PollType = "multiple" | "yesno" | "text" | "file";

export interface PollOption {
  id: string;
  text: string;
}

export interface PollResponse {
  id: string;
  pollId: string;
  userId: string;
  userName: string;
  optionId?: string;
  answerText?: string;
  fileUrl?: string;
  fileName?: string;
  comment?: string;
  createdAt: string;
}

export interface Poll {
  id: string;
  type: PollType;
  question: string;
  options?: PollOption[];
  createdBy: string;
  createdAt: string;
  isActive: boolean;
  responses?: PollResponse[];
  allowMultipleVotes?: boolean;   // اضافه شد - اگر true باشد کاربر می‌تواند چند بار رأی دهد
}
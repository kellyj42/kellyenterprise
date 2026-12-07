export interface FormActionState {
  error: boolean;
  message: string;
}

export const initialFormActionState: FormActionState = {
  error: false,
  message: "",
};

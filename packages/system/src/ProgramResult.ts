/** How a program run by `runProgram` ended: its exit code and what it printed. */
export type ProgramResult = {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
};

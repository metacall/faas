import { exec as syncExec, execFile as syncExecFile } from 'child_process';
import { promisify } from 'util';

export const exec = promisify(syncExec);
export const execFile = promisify(syncExecFile);

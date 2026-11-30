export const allowedRoots:string[]
export const rootFiles:string[]
export function exportable(file:string):boolean
export function exportSource(options?:{root?:string;out?:string;key?:string;requiredKey?:boolean}):Promise<void>

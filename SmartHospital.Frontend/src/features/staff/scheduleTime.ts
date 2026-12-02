// HTML time inputs return HH:mm; System.Text.Json TimeOnly expects HH:mm:ss.
export const apiTime = (value: string): string => /^\d{2}:\d{2}$/.test(value) ? `${value}:00` : value

/// <reference types="vite/client" />

declare module '*?url' {
  const src: string
  export default src
}

export {}

declare global {
  type ApiResult<T = unknown> = { ok: boolean } & T

  interface Window {
    api: {
      auth: {
        login: (u: string, p: string) => Promise<{ ok: boolean; token?: string; user?: { id: number; username: string; role: string }; error?: string }>
        logout: (token: string) => Promise<{ ok: boolean }>
        session: (token: string) => Promise<{ ok: boolean; user?: { id: number; username: string; role: string } }>
        changeCredentials: (
          token: string,
          payload: { currentPassword: string; newUsername?: string; newPassword?: string }
        ) => Promise<{ ok: boolean; user?: { id: number; username: string; role: string }; error?: string }>
      }
      users: {
        list: (token: string) => Promise<ApiResult<{ users?: unknown[]; error?: string }>>
        create: (token: string, u: string, p: string, role: string) => Promise<ApiResult<{ id?: number; error?: string }>>
        delete: (token: string, id: number) => Promise<ApiResult<{ error?: string }>>
      }
      company: {
        get: (token: string) => Promise<ApiResult<{ company?: Record<string, unknown> }>>
        save: (token: string, data: Record<string, string>) => Promise<ApiResult<{ error?: string }>>
      }
      persons: {
        list: (token: string) => Promise<ApiResult<{ persons?: unknown[] }>>
        save: (token: string, p: Record<string, unknown>) => Promise<ApiResult<{ id?: number; error?: string }>>
        delete: (token: string, id: number) => Promise<ApiResult>
      }
      transactions: {
        list: (token: string, opts?: { personId?: number }) => Promise<ApiResult<{ transactions?: unknown[] }>>
        add: (token: string, row: Record<string, unknown>) => Promise<ApiResult<{ id?: number }>>
        delete: (token: string, id: number) => Promise<ApiResult>
      }
      finance: {
        summary: (token: string) => Promise<
          ApiResult<{ totalRevenue?: number; totalExpenses?: number; netBalance?: number; invoicesTotal?: number }>
        >
      }
      invoices: {
        nextNumber: (token: string) => Promise<ApiResult<{ next?: string }>>
        save: (token: string, payload: Record<string, unknown>) => Promise<ApiResult<{ id?: number; error?: string }>>
        get: (token: string, id: number) => Promise<ApiResult<{ invoice?: Record<string, unknown>; items?: unknown[]; error?: string }>>
        list: (token: string) => Promise<ApiResult<{ invoices?: unknown[] }>>
        delete: (token: string, id: number) => Promise<ApiResult>
      }
      search: {
        global: (token: string, q: string) => Promise<ApiResult<{ invoices?: unknown[]; persons?: unknown[] }>>
      }
      analytics: {
        run: (token: string) => Promise<
          ApiResult<{
            revenueTrend?: { month: string; total: number }[]
            expenseTrend?: { month: string; total: number }[]
            unusual?: unknown[]
            forecastNextMonth?: number | null
          }>
        >
      }
      backup: {
        manual: (token: string) => Promise<ApiResult<{ path?: string; canceled?: boolean; error?: string }>>
        autoNow: (token: string) => Promise<ApiResult<{ path?: string | null }>>
        list: (token: string) => Promise<ApiResult<{ files?: { name: string; path: string; mtime: number }[] }>>
        restore: (token: string) => Promise<ApiResult<{ restart?: boolean; canceled?: boolean; error?: string }>>
      }
      seed: {
        sample: (token: string) => Promise<ApiResult<{ error?: string }>>
      }
      shell: {
        openPath: (path: string) => Promise<void>
        showItemInFolder: (filePath: string) => Promise<void>
        openDirectory: (dirPath: string) => Promise<void>
      }
    }
  }
}

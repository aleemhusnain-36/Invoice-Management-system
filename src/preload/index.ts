import { contextBridge, ipcRenderer } from 'electron'

const api = {
  auth: {
    login: (u: string, p: string) => ipcRenderer.invoke('auth:login', u, p),
    logout: (token: string) => ipcRenderer.invoke('auth:logout', token),
    session: (token: string) => ipcRenderer.invoke('auth:session', token),
    changeCredentials: (
      token: string,
      payload: { currentPassword: string; newUsername?: string; newPassword?: string }
    ) => ipcRenderer.invoke('auth:changeCredentials', token, payload)
  },
  users: {
    list: (token: string) => ipcRenderer.invoke('users:list', token),
    create: (token: string, username: string, password: string, role: string) =>
      ipcRenderer.invoke('users:create', token, username, password, role),
    delete: (token: string, id: number) => ipcRenderer.invoke('users:delete', token, id)
  },
  company: {
    get: (token: string) => ipcRenderer.invoke('company:get', token),
    save: (token: string, data: Record<string, string>) => ipcRenderer.invoke('company:save', token, data)
  },
  persons: {
    list: (token: string) => ipcRenderer.invoke('persons:list', token),
    save: (token: string, p: Record<string, unknown>) => ipcRenderer.invoke('persons:save', token, p),
    delete: (token: string, id: number) => ipcRenderer.invoke('persons:delete', token, id)
  },
  transactions: {
    list: (token: string, opts?: { personId?: number }) => ipcRenderer.invoke('transactions:list', token, opts),
    add: (token: string, row: Record<string, unknown>) => ipcRenderer.invoke('transactions:add', token, row),
    delete: (token: string, id: number) => ipcRenderer.invoke('transactions:delete', token, id)
  },
  finance: {
    summary: (token: string) => ipcRenderer.invoke('finance:summary', token)
  },
  invoices: {
    nextNumber: (token: string) => ipcRenderer.invoke('invoices:nextNumber', token),
    save: (token: string, payload: Record<string, unknown>) => ipcRenderer.invoke('invoices:save', token, payload),
    get: (token: string, id: number) => ipcRenderer.invoke('invoices:get', token, id),
    list: (token: string) => ipcRenderer.invoke('invoices:list', token),
    delete: (token: string, id: number) => ipcRenderer.invoke('invoices:delete', token, id)
  },
  search: {
    global: (token: string, q: string) => ipcRenderer.invoke('search:global', token, q)
  },
  analytics: {
    run: (token: string) => ipcRenderer.invoke('analytics:run', token)
  },
  backup: {
    manual: (token: string) => ipcRenderer.invoke('backup:manual', token),
    autoNow: (token: string) => ipcRenderer.invoke('backup:autoNow', token),
    list: (token: string) => ipcRenderer.invoke('backup:list', token),
    restore: (token: string) => ipcRenderer.invoke('backup:restore', token)
  },
  seed: {
    sample: (token: string) => ipcRenderer.invoke('seed:sample', token)
  },
  shell: {
    openPath: (path: string) => ipcRenderer.invoke('shell:openPath', path),
    showItemInFolder: (filePath: string) => ipcRenderer.invoke('shell:showItemInFolder', filePath),
    openDirectory: (dirPath: string) => ipcRenderer.invoke('shell:openDirectory', dirPath)
  }
}

contextBridge.exposeInMainWorld('api', api)

export type ElectronAPI = typeof api

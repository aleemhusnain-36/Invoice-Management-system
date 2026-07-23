import { contextBridge, ipcRenderer } from "electron";

const api = {
  auth: {
    login: (u, p) => ipcRenderer.invoke("auth:login", u, p),
    logout: (token) => ipcRenderer.invoke("auth:logout", token),
    session: (token) => ipcRenderer.invoke("auth:session", token),
    changeCredentials: (token, payload) =>
      ipcRenderer.invoke("auth:changeCredentials", token, payload),
  },
  users: {
    list: (token) => ipcRenderer.invoke("users:list", token),
    create: (token, username, password, role) =>
      ipcRenderer.invoke("users:create", token, username, password, role),
    delete: (token, id) => ipcRenderer.invoke("users:delete", token, id),
  },
  company: {
    get: (token) => ipcRenderer.invoke("company:get", token),
    save: (token, data) => ipcRenderer.invoke("company:save", token, data),
  },
  persons: {
    list: (token) => ipcRenderer.invoke("persons:list", token),
    save: (token, p) => ipcRenderer.invoke("persons:save", token, p),
    delete: (token, id) => ipcRenderer.invoke("persons:delete", token, id),
  },
  transactions: {
    list: (token, opts) => ipcRenderer.invoke("transactions:list", token, opts),
    add: (token, row) => ipcRenderer.invoke("transactions:add", token, row),
    delete: (token, id) => ipcRenderer.invoke("transactions:delete", token, id),
  },
  finance: {
    summary: (token) => ipcRenderer.invoke("finance:summary", token),
  },
  invoices: {
    nextNumber: (token) => ipcRenderer.invoke("invoices:nextNumber", token),
    save: (token, payload) =>
      ipcRenderer.invoke("invoices:save", token, payload),
    get: (token, id) => ipcRenderer.invoke("invoices:get", token, id),
    list: (token) => ipcRenderer.invoke("invoices:list", token),
    delete: (token, id) => ipcRenderer.invoke("invoices:delete", token, id),
  },
  search: {
    global: (token, q) => ipcRenderer.invoke("search:global", token, q),
  },
  analytics: {
    run: (token) => ipcRenderer.invoke("analytics:run", token),
  },
  backup: {
    manual: (token) => ipcRenderer.invoke("backup:manual", token),
    autoNow: (token) => ipcRenderer.invoke("backup:autoNow", token),
    list: (token) => ipcRenderer.invoke("backup:list", token),
    restore: (token) => ipcRenderer.invoke("backup:restore", token),
  },
  seed: {
    sample: (token) => ipcRenderer.invoke("seed:sample", token),
  },
  shell: {
    openPath: (path) => ipcRenderer.invoke("shell:openPath", path),
    showItemInFolder: (filePath) =>
      ipcRenderer.invoke("shell:showItemInFolder", filePath),
    openDirectory: (dirPath) =>
      ipcRenderer.invoke("shell:openDirectory", dirPath),
  },
  employeeDocScan: {
    pickFolder: (token) => ipcRenderer.invoke('employeeDocScan:pickFolder', token),
    scanFolder: (token, folderPath) => ipcRenderer.invoke('employeeDocScan:scanFolder', token, folderPath),
    confirmAndGenerate: (token, groups) => ipcRenderer.invoke('employeeDocScan:confirmAndGenerate', token, groups),
    onProgress: (callback) => {
      const sub = (_e, data) => callback(data);
      ipcRenderer.on('employeeDocScan:progress', sub);
      return () => ipcRenderer.off('employeeDocScan:progress', sub);
    }
  },
  employees: {
    list: (token) => ipcRenderer.invoke('employees:list', token)
  },
  employeeDocuments: {
    listAllBatches: (token) => ipcRenderer.invoke('employeeDocuments:listAllBatches', token),
    listBatches: (token, employeeId) => ipcRenderer.invoke('employeeDocuments:listBatches', token, employeeId),
    openFile: (token, path) => ipcRenderer.invoke('employeeDocuments:openFile', token, path),
    deleteBatch: (token, batchId) => ipcRenderer.invoke('employeeDocuments:deleteBatch', token, batchId)
  }
};

contextBridge.exposeInMainWorld("api", api);

import axios from "axios";
import { Method, Config } from './Init.js'


const REMEMBER_DURATION_MIN = 30 * 24 * 60; // 1 month (30 days)
const SESSION_DURATION_MIN = 8 * 60;        // 8 hours
const REMEMBER_DURATION_MS = REMEMBER_DURATION_MIN * 60 * 1000;
const SESSION_DURATION_MS = SESSION_DURATION_MIN * 60 * 1000;

const isRememberMeEnabled = () => {
        try {
                return typeof localStorage !== 'undefined' && localStorage.getItem('cloudnet_remember_me') === 'true';
        } catch {
                return false;
        }
};

const clearStoredAuth = () => {
        try {
                localStorage.removeItem("token");
                localStorage.removeItem("uid");
                localStorage.removeItem("unqkey");
                localStorage.removeItem("cloudnet_token_expires_at");
                localStorage.removeItem("userSession");
        } catch (_) {}
        if (typeof document !== 'undefined') {
                document.cookie.split(";").forEach(cookie => {
                        const name = cookie.split("=")[0].trim();
                        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
                });
        }
};

const getActiveAuthData = () => {
        let authData = Method.getCookie("authdata");

        if (typeof authData === "string") {
                try { authData = JSON.parse(authData); }
                catch { authData = null; }
        }

        // Enforce frontend session duration (1 month if Remember Me, 8 hours otherwise)
        if (authData?.expiresAt && Date.now() > Number(authData.expiresAt)) {
                Method.setCookie("authdata", "", -1);
                authData = null;
        }

        // Restore from localStorage only when Remember Me is enabled
        if (!authData?.token && isRememberMeEnabled()) {
                const token = localStorage.getItem('token');
                const uid = localStorage.getItem('uid');
                const uniqueid = localStorage.getItem('unqkey');
                const expiresAt = Number(localStorage.getItem('cloudnet_token_expires_at') || 0);
                if (token && uid && (!expiresAt || Date.now() < expiresAt)) {
                        const resolvedExpiry = expiresAt || (Date.now() + REMEMBER_DURATION_MS);
                        authData = { token, uid, uniqueid, expiresAt: resolvedExpiry };
                        const remainingMin = Math.max(1, Math.ceil((resolvedExpiry - Date.now()) / 60000));
                        Method.setCookie("authdata", authData, remainingMin);
                } else if (expiresAt && Date.now() >= expiresAt) {
                        clearStoredAuth();
                }
        }

        return authData?.token ? authData : null;
};

const saveAuthToken = (headers = {}) => {
        const newToken = headers?.token || headers?.key;
        if (!newToken) return;

        let existing = Method.getCookie("authdata");
        if (typeof existing === "string") {
                try { existing = JSON.parse(existing); }
                catch { existing = {}; }
        }
        existing = existing || {};

        const remembered = isRememberMeEnabled();
        const durationMinutes = remembered ? REMEMBER_DURATION_MIN : SESSION_DURATION_MIN;
        const durationMs = remembered ? REMEMBER_DURATION_MS : SESSION_DURATION_MS;
        const expiresAt = Date.now() + durationMs;

        const authCookie = {
                token: newToken,
                uid: headers?.uid || existing.uid || localStorage.getItem('uid') || "",
                uniqueid: headers?.unqkey || existing.uniqueid || localStorage.getItem('unqkey') || "",
                expiresAt
        };
        if (existing.name) authCookie.name = existing.name;

        Method.setCookie("authdata", authCookie, durationMinutes);

        if (remembered) {
                try {
                        localStorage.setItem('token', newToken);
                        if (authCookie.uid) localStorage.setItem('uid', authCookie.uid);
                        if (authCookie.uniqueid) localStorage.setItem('unqkey', authCookie.uniqueid);
                        localStorage.setItem('cloudnet_token_expires_at', String(expiresAt));
                } catch (_) {}
        } else {
                try {
                        localStorage.removeItem('token');
                        localStorage.removeItem('uid');
                        localStorage.removeItem('unqkey');
                        localStorage.removeItem('cloudnet_token_expires_at');
                        localStorage.removeItem('cloudnet_remembered_credentials');
                } catch (_) {}
        }
};

const UNROTATED_PATH_PATTERNS = [
        /\/login$/i,
        /\/register$/i,
        /\/getaccesstoken$/i,
        /\/telegram\/auth\//i,
        /\/auth\/2fa\//i,
        /\/forgot/i,
        /\/reset/i
];

const needsRotationQueue = (url = "") => {
        const cleanUrl = String(url).split("?")[0];
        return !UNROTATED_PATH_PATTERNS.some((rx) => rx.test(cleanUrl));
};

let rotationQueue = Promise.resolve();

const releaseQueueSlot = (config) => {
        if (config && typeof config.__releaseRotation === "function") {
                const fn = config.__releaseRotation;
                config.__releaseRotation = null;
                fn();
        }
};

axios.interceptors.request.use(
        async (config) => {
                // Serialize authenticated calls so parallel requests always use the latest rotated JWT
                if (needsRotationQueue(config.url)) {
                        let release;
                        const myTurn = new Promise((resolve) => { release = resolve; });
                        const prev = rotationQueue;
                        rotationQueue = myTurn;
                        await prev;
                        config.__releaseRotation = release;
                }

                const authData = getActiveAuthData();

                if (authData?.token) config.headers.token = `Bearer ${authData.token}`;
                if (authData?.uid) config.headers.uid = authData.uid;
                if (authData?.uniqueid) config.headers.unqkey = authData.uniqueid;
                if (authData?.name) config.headers.username = authData.name;
                if (typeof window !== "undefined") {
                        const path = window.location.pathname || "";
                        config.headers.pagename = path.replace(/^\//, "");
                }
                config.headers.platform = "web"
                return config;
        },
        (error) => {
                releaseQueueSlot(error?.config);
                return Promise.reject(error);
        }
);

// 🔄 Always save newly rotated JWT from every API response + Logout on 401
let isRedirecting401 = false;
axios.interceptors.response.use(
        (response) => {
                saveAuthToken(response.headers);
                releaseQueueSlot(response.config);
                return response;
        },
        (error) => {
                if (error.response && error.response.status !== 401) {
                        saveAuthToken(error.response.headers);
                }
                releaseQueueSlot(error?.config);

                if (error.response && (error.response.status === 428 || error.response.data?.code === 'TELEGRAM_SESSION_REVOKED')) {
                        if (typeof window !== 'undefined') {
                                window.dispatchEvent(new CustomEvent('cloudnet:telegram-session-revoked', {
                                        detail: { message: error.response.data?.message }
                                }));
                        }
                }
                if (error.response && error.response.status === 401) {
                        if (!isRedirecting401) {
                                isRedirecting401 = true;
                                const msg = error.response.data?.message || "Session expired or unauthorized. Please log in again.";
                                try {
                                        sessionStorage.setItem("sessionExpiredMsg", msg);
                                } catch (_) {}
                                clearStoredAuth();

                                if (typeof window !== 'undefined') {
                                        window.dispatchEvent(new CustomEvent('cloudnet:unauthorized'));
                                }

                                window.location.href = "/login";
                        }
                }
                return Promise.reject(error);
        }
);

export default class APIs {

        // 🔒 SAFE POST
        async safePost(url, body = {}, headers = {}) {
                try {
                        const response = await axios.post(`${Config.backendurl}${url}`, body, { headers });
                        saveAuthToken(response.headers);
                        return { ...response.data, __headers: response.headers };
                } catch (error) {
                        if (error.response) return error.response.data;
                        return { status: 500, message: "Network Connection Error" };
                }
        }

        // ⬇️ SAFE GET
        async safeGet(url, headers = {}) {
                try {
                        const response = await axios.get(`${Config.backendurl}${url}`, { headers });
                        return response.data;
                } catch (error) {
                        if (error.response) return error.response.data;
                        return { status: 500, message: "Network Connection Error" };
                }
        }

        // 🗑️ SAFE DELETE
        async safeDelete(url, data = {}) {
                try {
                        const response = await axios.delete(`${Config.backendurl}${url}`, { data });
                        return response.data;
                } catch (error) {
                        if (error.response) return error.response.data;
                        return { status: 500, message: "Network Connection Error" };
                }
        }

        // ✏️ SAFE PUT
        async safePut(url, body = {}, headers = {}) {
                try {
                        const response = await axios.put(`${Config.backendurl}${url}`, body, { headers });
                        return response.data;
                } catch (error) {
                        if (error.response) return error.response.data;
                        return { status: 500, message: "Network Connection Error" };
                }
        }

        // 🔑 AUTH
        async GetAccessToken(email) {

                document.cookie.split(";").forEach(cookie => {
                        const name = cookie.split("=")[0].trim();
                        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
                });

                const unqkey = Method.generateRandomString(25);
                const unqid = Method.generateuuid();
                const mainKey = Config.accesskey;
                const id = Method.generateRandomNumber(4);
                const key = Method.secureHash(mainKey, unqkey, unqid, id);

                const headers = { key, unqkey, unqid, issuer: Config.issuer, code: email, id };

                const result = await this.safePost("getaccesstoken", {}, headers);
                return result;
        }

        async Login(email, password, rememberMe = false) {
                const isRemembered = Boolean(rememberMe);
                try {
                        localStorage.setItem('cloudnet_remember_me', isRemembered ? 'true' : 'false');
                } catch (_) {}
                const result = await this.safePost("login", { email, password, rememberMe: isRemembered });
                if (result.status === 200 && !result.requires2FA) {
                        Method.setCookie("admindata", result.data, isRemembered ? REMEMBER_DURATION_MIN : SESSION_DURATION_MIN);
                        if (result.permission) {
                                Method.setPermissions(result.permission);
                        }
                        await this.LoginData(result.data)
                }
                return result;
        }

        async VerifyAdmin2FA(email, tempToken, code) {
                const result = await this.safePost("auth/2fa/verify", { email, tempToken, code });
                if (result.status === 200) {
                        Method.setCookie("admindata", result.data);
                        if (result.permission) {
                                Method.setPermissions(result.permission);
                        }
                        await this.LoginData(result.data);
                }
                return result;
        }

        async LoginData(userdata) {
                const result = await this.safePost("logindata", {});
                if (result.status === 200) {
                        Method.setPermissions(result.permission);
                        if (result.data) Method.setCookie("admindata", result.data);
                        if (result.menus) Method.setCookie("menus", result.menus);
                        Method.setCookie("backgroundimgs", result.bgimgs);
                }
                return result;
        }

        async GoogleLogin(name, email, number) {
                const result = await this.safePost("employee/google/login", { name, email, number });
                if (result.status === 200) {
                        Method.setCookie("admindata", result);
                        await this.LoginData(result.data)
                }
                return result;
        }

        async GetDeviceToken(token) {
                const result = await this.safePost("getdevicetoken", { token });

                return result
        }

        async getActiveSessions() {
                return this.safeGet(`cloudnet/user/sessions`);
        }

        async revokeSession(tokenId) {
                return this.safePost(`cloudnet/user/sessions/revoke`, { tokenId });
        }

        async ChangeForgotPassword(email, password, cnfpassword, token) {
                const result = await this.safePost("emp/change/forgot/password", { email, password, cnfpassword, token });
                if (result.status === 200 && result.token) {
                        localStorage.setItem("token", result.token);
                        Method.setCookie("customerdata", result);
                }
                return result;
        }

        async ChangeTheme(id, darkmodeaccess) {
                const result = await this.safePost("emp/change/theme", { _id: id, darkmodeaccess: darkmodeaccess });
                if (result.status === 200) {
                        const admin = Method.getCookie("admindata");

                        if (!admin) return;

                        const updated = {
                                ...JSON.parse(admin),
                                darkmodeaccess: darkmodeaccess
                        };

                        Method.setCookie("admindata", updated);
                }
                return result;
        }

        async Logout() {
                const result = await this.safePost("logout", {});

                if (result.status === 200) {
                        localStorage.clear();
                        sessionStorage.clear();

                        document.cookie.split(";").forEach(cookie => {
                                const name = cookie.split("=")[0].trim();
                                document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
                        });
                }

                return { status: 200, message: "Logged out successfully" };
        }

        fetchCustomerSupport(pageno = 1, pagelimit = 20, sort = { _id: -1 }, filter = {}, projection = {}, searchtext = "") {
                return this.safePost(`contactus`, {
                        paginationinfo: { pageno, pagelimit, sort, projection, filter },
                        searchtext
                });
        }

        ResolveCustomerSupport(id, remark) {
                return this.safePost(`resolve/contactus`, { _id: id, remark: remark, iscompleted: 1 });
        }

        // 🔔 NOTIFICATIONS
        ListNotification(pageno = 1, pagelimit = 10, sort = { _id: -1 }, filter = {}, projection = {}, searchtext = "") {
                return this.safePost(`notification/list`, {
                        paginationinfo: { pageno, pagelimit, sort, projection, filter },
                        searchtext
                });
        }

        ReadNotification(payload) {
                return this.safePost(`notification/read`, payload);
        }

        // 🍽️ Background
        fetchBackground() {
                return this.safePost(`background/list`, {});
        }

        CreateUpdateBackground(route = "add", payload) {
                return this.safePost(`background/${route}`, payload);
        }

        RemoveBackground(id) {
                return this.safeDelete(`background/delete`, { _id: id });
        }

        // 🍽️ MENUS
        fetchMenus(pageno = 1, pagelimit = 20, sort = { _id: -1 }, filter = {}, projection = {}, searchtext = "") {
                return this.safePost(`menu/list`, {
                        paginationinfo: { pageno, pagelimit, sort, projection, filter },
                        searchtext
                });
        }

        CreateUpdateMenus(route = "add", payload) {
                return this.safePost(`menu/${route}`, payload);
        }

        RemoveMenus(id) {
                return this.safeDelete(`menu/remove`, { _id: id });
        }

        // 🍛 FOOD ITEMS
        fetchFoodItems(pageno = 1, pagelimit = 20, sort = { number: 1 }, filter = {}, projection = {}, searchtext = "") {
                return this.safePost(`fooditems/list`, {
                        paginationinfo: { pageno, pagelimit, sort, projection, filter },
                        searchtext
                });
        }

        CreateUpdateFoodItems(route = "add", payload) {
                return this.safePost(`fooditems/${route}`, payload);
        }

        RemoveFoodItems(id) {
                return this.safeDelete(`fooditems/remove`, { _id: id });
        }

        // 🗂️ CATEGORY
        fetchCategory(pageno = 1, pagelimit = 20, sort = { number: 1 }, filter = {}, projection = {}, searchtext = "") {
                return this.safePost(`category/list`, {
                        paginationinfo: { pageno, pagelimit, sort, projection, filter },
                        searchtext
                });
        }

        CreateUpdateCategory(route = "add", payload) {
                return this.safePost(`category/${route}`, payload);
        }

        RemoveCategory(id) {
                return this.safeDelete(`category/remove`, { _id: id });
        }

        // 🪑 TABLES
        fetchTables(pageno = 1, pagelimit = 20, sort = { number: 1 }, filter = {}, projection = {}, searchtext = "") {
                return this.safePost(`tables/list`, {
                        paginationinfo: { pageno, pagelimit, sort, projection, filter },
                        searchtext
                });
        }

        CreateUpdateTables(route = "add", payload) {
                return this.safePost(`table/${route}`, payload);
        }

        RemoveTables(id) {
                return this.safeDelete(`table/remove`, { _id: id });
        }

        // 👤 CUSTOMER
        fetchCustomerDetails(pageno = 1, pagelimit = 20, sort = { number: 1 }, filter = {}, projection = {}, searchtext = "") {
                return this.safePost(`customer/list`, {
                        paginationinfo: { pageno, pagelimit, sort, projection, filter },
                        searchtext
                });
        }

        // 👤 EMPLOYEE USER ROLES

        fetchUserRoles(pageno = 1, pagelimit = 20, sort = { number: 1 }, filter = {}, projection = {}, searchtext = "") {
                return this.safePost(`userroles/list`, {
                        paginationinfo: { pageno, pagelimit, sort, projection, filter },
                        searchtext
                });
        }

        AddUserRole(data) {
                return this.safePost("userroles/add", data);
        }

        UpdateUserRole(data) {
                return this.safePost("userroles/update", data);
        }

        RemoveUserRole(id) {
                return this.safeDelete(`userroles/delete`, { _id: id });
        }

        // 👤 EMPLOYEES
        fetchEmployees(pageno = 1, pagelimit = 20, sort = { number: 1 }, filter = {}, projection = {}, searchtext = "") {
                return this.safePost(`employee/list`, {
                        paginationinfo: { pageno, pagelimit, sort, projection, filter },
                        searchtext
                });
        }

        // 🔐 PERMISSIONS
        ListPermissions(payload) {
                return this.safePost(`permissions/list`, payload);
        }

        AddUpdatePermissions(payload) {
                return this.safePost(`permissions/addupdate`, payload);
        }

        AddEmployees(payload) {
                return this.safePost(`employee/add`, payload);
        }

        UpdateEmployees(payload) {
                return this.safePost(`employee/update`, payload);
        }

        UpdateProfile(payload) {
                return this.safePost(`emp/update/profile`, payload);
        }

        UpdateEmpStatus(payload) {
                return this.safePost(`employee/toggle/status`, payload);
        }

        Setup2FA() {
                return this.safePost("emp/2fa/setup", {});
        }

        Enable2FA(code) {
                return this.safePost("emp/2fa/enable", { code });
        }

        Disable2FA(code) {
                return this.safePost("emp/2fa/disable", { code });
        }

        // 💰 PAYMENTS
        ListPendingPayments(pageno = 1, pagelimit = 20, sort = { number: 1 }, filter = {}, projection = {}, searchtext = "") {
                return this.safePost(`list/orders`, {
                        paginationinfo: { pageno, pagelimit, sort, projection, filter },
                        searchtext
                });
        }

        AdminPaymentVerify(orderId, customerid, url) {
                return this.safePost(`admin/payments/received`, { _id: orderId, customerid, url, status: 2 });
        }

        // 🔐 OTP
        SendOTP(email) {
                return this.safePost(`admin/send/otp`, { email });
        }

        VerifyOTP(email, otp) {
                return this.safePost(`verify/otp`, { email, otp });
        }

        async VerifyResetToken(token, email) {
                return this.safePost("verify/otp/token", { token, email });
        }

        async ListRating(pageno = 1, pagelimit = 20, sort = { number: 1 }, filter = {}, projection = {}, searchtext = "") {
                return this.safePost("rating", {
                        paginationinfo: { pageno, pagelimit, sort, projection, filter },
                        searchtext
                });
        }

        fetchShiftTimes(pageno = 1, pagelimit = 50, sort = { _id: -1 }, filter = {}, projection = {}, searchtext = "") {
                return this.safePost(`shift/time/list`, {
                        paginationinfo: { pageno, pagelimit, sort, projection, filter },
                        searchtext
                });
        }

        CreateShiftTime(payload) {
                return this.safePost(`shift/time/add`, payload);
        }

        fetchShiftAssigns(pageno = 1, pagelimit = 50, sort = { _id: -1 }, filter = {}, projection = {}, searchtext = "") {
                return this.safePost(`shift/assign/list`, {
                        paginationinfo: { pageno, pagelimit, sort, projection, filter },
                        searchtext
                });
        }

        CreateShiftAssign(payload) {
                return this.safePost(`shift/assign/add`, payload);
        }

        UpdateShiftAssign(payload) {
                return this.safePost(`shift/assign/update`, payload);
        }

        RemoveShiftAssign(id) {
                return this.safePost(`shift/assign/delete`, { _id: id });
        }

        // --- Cloud.net Folders ---
        async createFolder(payload) {
                return this.safePost(`cloudnet/folders`, payload);
        }

        async getFolders(parentFolderId = null) {
                const url = parentFolderId ? `cloudnet/folders?parentFolderId=${parentFolderId}` : `cloudnet/folders`;
                return this.safeGet(url);
        }

        async getBreadcrumbs(folderId) {
                return this.safePost(`cloudnet/folders/breadcrumbs`, { folderId });
        }

        async renameFolder(folderId, name) {
                try {
                        const response = await axios.put(`${Config.backendurl}cloudnet/folders/rename`, { folderId, name });
                        return response.data;
                } catch (error) {
                        if (error.response) return error.response.data;
                        return { status: 500, message: "Network Connection Error" };
                }
        }

        async updateFolderColor(folderId, color) {
                return this.safePut(`cloudnet/folders/color`, { folderId, color });
        }

        async togglePinFolder(folderId, isPinned) {
                return this.safePut(`cloudnet/folders/pin`, { folderId, isPinned });
        }

        async deleteFolder(folderId) {
                return this.safeDelete(`cloudnet/folders/delete`, { folderId });
        }

        async moveFolder(folderId, targetFolderId) {
                return this.safePut(`cloudnet/folders/move`, { folderId, targetFolderId });
        }

        async downloadFolder(folderId) {
                try {
                        const response = await axios.post(`${Config.backendurl}cloudnet/folders/download`, { folderId }, { responseType: 'blob' });
                        return response;
                } catch (error) {
                        return { status: 500, message: "Network Connection Error" };
                }
        }

        // --- Cloud.net Shares ---
        async shareItem(itemId, itemType, mobileNumber, permission = 'view', canDownload = true, canUpload = false) {
                return this.safePost(`cloudnet/shares/share`, { itemId, itemType, mobileNumber, permission, canDownload, canUpload });
        }

        async updateSharePermissions(shareId, permissions = {}) {
                return this.safePost(`cloudnet/shares/update`, { shareId, ...permissions });
        }

        async getSharedWithMe() {
                return this.safeGet(`cloudnet/shares/shared-with-me`);
        }

        async getSharedFolderContents(folderId) {
                return this.safeGet(`cloudnet/shares/folder-contents?folderId=${folderId}`);
        }

        async getItemShares(itemId) {
                return this.safeGet(`cloudnet/shares/item-shares?itemId=${itemId}`);
        }

        async removeShare(shareId, itemId, targetUserId) {
                return this.safeDelete(`cloudnet/shares/remove`, { shareId, itemId, targetUserId });
        }

        // --- Cloud.net Trash ---
        async getTrash() {
                return this.safeGet(`cloudnet/trash`);
        }

        async recoverTrashFolder(folderId) {
                return this.safePost(`cloudnet/trash/recover`, { folderId });
        }

        async permanentDeleteTrashFolder(folderId) {
                return this.safeDelete(`cloudnet/trash/delete`, { folderId });
        }

        async emptyBin() {
                return this.safeDelete(`cloudnet/trash/empty`, {});
        }

        async recoverTrashFile(fileId) {
                return this.safePost(`cloudnet/files/recover`, { fileId });
        }

        async permanentDeleteTrashFile(fileId) {
                return this.safeDelete(`cloudnet/files/delete-permanent`, { fileId });
        }

        // --- Cloud.net Files ---
        async uploadFiles(formData, config = {}) {
                // We use raw axios for FormData because it requires specific headers
                return axios.post(`${Config.backendurl}cloudnet/files/upload`, formData, config)
                        .then(res => res.data)
                        .catch(err => {
                            if (axios.isCancel(err)) throw err;
                            return { status: err.response?.status || 500, message: err.response?.data?.message || err.message };
                        });
        }

        async initChunkedUpload(payload, config = {}) {
                return axios.post(`${Config.backendurl}cloudnet/files/upload/init`, payload, config)
                        .then(res => res.data)
                        .catch(err => {
                            if (axios.isCancel(err)) throw err;
                            return {
                                status: err.response?.status || 500,
                                message: err.response?.data?.message || err.message,
                                code: err.response?.data?.code,
                                telegramConnected: err.response?.data?.telegramConnected
                            };
                        });
        }

        async uploadChunk(chunkHeaders, chunkBlob, config = {}) {
                return axios.post(`${Config.backendurl}cloudnet/files/upload/chunk`, chunkBlob, {
                        timeout: 180000,
                        ...config,
                        headers: {
                                'Content-Type': 'application/octet-stream',
                                ...chunkHeaders,
                                ...(config.headers || {})
                        },
                        transformRequest: [(data) => data]
                })
                        .then(res => res.data)
                        .catch(err => {
                            if (axios.isCancel(err)) throw err;
                            const status = err.response?.status || (err.code === 'ECONNABORTED' ? 408 : 500);
                            const serverMsg = typeof err.response?.data === 'object' ? err.response?.data?.message : '';
                            return {
                                status,
                                message: serverMsg || err.message || `Chunk upload failed (HTTP ${status})`,
                                code: err.response?.data?.code,
                                telegramConnected: err.response?.data?.telegramConnected
                            };
                        });
        }

        async completeChunkedUpload(payload, config = {}) {
                return axios.post(`${Config.backendurl}cloudnet/files/upload/complete`, payload, config)
                        .then(res => res.data)
                        .catch(err => {
                            if (axios.isCancel(err)) throw err;
                            return {
                                status: err.response?.status || 500,
                                message: err.response?.data?.message || err.message,
                                code: err.response?.data?.code,
                                telegramConnected: err.response?.data?.telegramConnected
                            };
                        });
        }

        async uploadFolder(formData, config = {}) {
                return axios.post(`${Config.backendurl}cloudnet/files/upload-folder`, formData, config)
                        .then(res => res.data)
                        .catch(err => {
                            if (axios.isCancel(err)) throw err;
                            return { status: err.response?.status || 500, message: err.response?.data?.message || err.message };
                        });
        }

        async getUploadProgress(uploadId) {
                return this.safeGet(`cloudnet/files/upload-progress/${uploadId}`);
        }

        async cancelUpload(uploadId) {
                return this.safePost(`cloudnet/files/upload-cancel/${uploadId}`, {});
        }

        async downloadFile(fileId, vaultToken = null) {
                const headers = vaultToken ? { 'x-vault-token': vaultToken } : undefined;
                return axios.post(`${Config.backendurl}cloudnet/files/download`, { fileId, ...(vaultToken ? { vaultToken } : {}) }, { 
                        responseType: 'blob',
                        ...(headers ? { headers } : {})
                });
        }

        async deleteFile(fileId) {
                return this.safePost(`cloudnet/files/delete`, { fileId });
        }

        async moveFile(fileId, targetParentFolderId) {
                return this.safePost(`cloudnet/files/move`, { fileId, targetParentFolderId });
        }

        async toggleStar(itemId, type, isStarred) {
                return this.safePost(`cloudnet/star/toggle`, { itemId, type, isStarred });
        }

        async getStarred() {
                return this.safeGet(`cloudnet/star`);
        }

        async recordRecentFile(fileId) {
                return this.safePost(`cloudnet/files/recent`, { fileId });
        }

        async getRecentFiles() {
                return this.safeGet(`cloudnet/files/recent`);
        }

        async searchAll(query) {
                return axios.get(`${Config.backendurl}cloudnet/search`, {
                        params: { q: query }
                })
                        .then(res => res.data)
                        .catch(err => ({
                                status: err.response?.status || 500,
                                message: err.response?.data?.message || err.message,
                                data: null
                        }));
        }

        // --- Hidden / Private Vault APIs ---
        async getVaultStatus(vaultToken = null) {
                const config = vaultToken ? { headers: { 'x-vault-token': vaultToken } } : {};
                return axios.get(`${Config.backendurl}cloudnet/vault/status`, config)
                        .then(res => res.data)
                        .catch(err => ({
                                status: err.response?.status || 500,
                                message: err.response?.data?.message || err.message,
                                data: err.response?.data?.data || null
                        }));
        }

        async setupVaultPassword(password) {
                return axios.post(`${Config.backendurl}cloudnet/vault/setup`, { password })
                        .then(res => res.data)
                        .catch(err => ({
                                status: err.response?.status || 500,
                                message: err.response?.data?.message || err.message,
                                data: err.response?.data?.data || null
                        }));
        }

        async unlockVault(password) {
                return axios.post(`${Config.backendurl}cloudnet/vault/unlock`, { password })
                        .then(res => res.data)
                        .catch(err => ({
                                status: err.response?.status || 500,
                                message: err.response?.data?.message || err.message,
                                data: err.response?.data?.data || null
                        }));
        }

        async changeVaultPassword(currentPassword, newPassword) {
                return axios.post(`${Config.backendurl}cloudnet/vault/change-password`, { currentPassword, newPassword })
                        .then(res => res.data)
                        .catch(err => ({
                                status: err.response?.status || 500,
                                message: err.response?.data?.message || err.message,
                                data: err.response?.data?.data || null
                        }));
        }

        async getHiddenFiles(vaultToken) {
                return axios.get(`${Config.backendurl}cloudnet/vault/files`, {
                        headers: { 'x-vault-token': vaultToken }
                })
                        .then(res => res.data)
                        .catch(err => ({
                                status: err.response?.status || 500,
                                message: err.response?.data?.message || err.message,
                                data: err.response?.data?.data || null
                        }));
        }

        async hideFiles(fileIds) {
                const ids = Array.isArray(fileIds) ? fileIds : [fileIds];
                return axios.post(`${Config.backendurl}cloudnet/vault/hide`, { fileIds: ids })
                        .then(res => res.data)
                        .catch(err => ({
                                status: err.response?.status || 500,
                                message: err.response?.data?.message || err.message,
                                data: err.response?.data?.data || null
                        }));
        }

        async unhideFile(fileId, vaultToken) {
                return axios.post(`${Config.backendurl}cloudnet/vault/unhide`, { fileId }, {
                        headers: { 'x-vault-token': vaultToken }
                })
                        .then(res => res.data)
                        .catch(err => ({
                                status: err.response?.status || 500,
                                message: err.response?.data?.message || err.message,
                                data: err.response?.data?.data || null
                        }));
        }

        // --- Cloud.net APIs ---
        async getDashboard() {
                const response = await axios.get(`${Config.backendurl}cloudnet/user/dashboard`);
                return response.data;
        }

        async getMe() {
                const response = await axios.get(`${Config.backendurl}cloudnet/user/me`);
                return response.data;
        }

        async updateUserProfile(payload) {
                return axios.put(`${Config.backendurl}cloudnet/user/profile`, payload)
                        .then(res => res.data)
                        .catch(err => ({
                                status: err.response?.status || 500,
                                message: err.response?.data?.message || err.message
                        }));
        }

        async sendTelegramCode(payload) {
                return this.safePost(`cloudnet/telegram/auth/sendCode`, payload);
        }

        async verifyTelegramCode(payload) {
                return this.safePost(`cloudnet/telegram/auth/verifyCode`, payload);
        }

        async register(payload) {
                return this.safePost(`register`, payload);
        }
}

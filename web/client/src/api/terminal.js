import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || '';

/**
 * 终端 API 封装
 */
export const terminalApi = {
  /**
   * 创建新会话
   * @param {Object} options - 会话选项
   * @param {string} options.name - 会话名称
   * @param {string} options.shell - Shell 路径
   * @returns {Promise<{sessionId: string, name: string, shell: string}>}
   */
  createSession(options = {}) {
    return axios.post(`${BASE_URL}/api/terminal/sessions`, options)
      .then(res => res.data);
  },

  /**
   * 获取所有会话
   * @returns {Promise<Array<{sessionId: string, name: string, shell: string, createdAt: string}>>}
   */
  getSessions() {
    return axios.get(`${BASE_URL}/api/terminal/sessions`)
      .then(res => res.data);
  },

  /**
   * 关闭会话
   * @param {string} sessionId - 会话 ID
   * @returns {Promise<{success: boolean}>}
   */
  closeSession(sessionId) {
    return axios.delete(`${BASE_URL}/api/terminal/sessions/${sessionId}`)
      .then(res => res.data);
  },

  /**
   * 重命名会话
   * @param {string} sessionId - 会话 ID
   * @param {string} name - 新名称
   * @returns {Promise<{success: boolean}>}
   */
  renameSession(sessionId, name) {
    return axios.put(`${BASE_URL}/api/terminal/sessions/${sessionId}/name`, { name })
      .then(res => res.data);
  },
};

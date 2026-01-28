/**
 * 临时数据库连接器
 * 警告：直接在前端连接数据库存在严重的安全风险，会暴露数据库凭证
 * 建议仅用于测试目的，生产环境必须使用后端API作为中间层
 */

// 数据库配置 - 请在此处填入您的数据库连接信息
const DB_CONFIG = {
    server: 'rm-2vc67f83b2xlczm48go.mssql.cn-chengdu.rds.aliyuncs.com', // 数据库服务器地址
    database: 'YellowPage', // 数据库名称
    user: 'YellowPageApp', // 数据库用户名
    password: 'kave0876', // 数据库密码
    options: {
        encrypt: true, // 阿里云SQL Server需要加密连接
        trustServerCertificate: false, // 不建议信任服务器证书
        port: 1433 // SQL Server默认端口
    }
};

// 数据库连接类
class DatabaseConnector {
    constructor() {
        this.isInitialized = false;
        this.init();
    }

    // 初始化数据库连接
    async init() {
        try {
            // 检查是否已加载mssql库
            if (typeof mssql === 'undefined') {
                // 动态加载mssql库
                await this.loadMssqlLibrary();
            }
            this.isInitialized = true;
            console.log('数据库连接器初始化成功');
        } catch (error) {
            console.error('数据库连接器初始化失败:', error);
            this.isInitialized = false;
        }
    }

    // 动态加载mssql库
    async loadMssqlLibrary() {
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/mssql/6.3.1/mssql.min.js';
            script.onload = resolve;
            script.onerror = () => reject(new Error('Failed to load mssql library'));
            document.head.appendChild(script);
        });
    }

    // 搜索名片
    async search(keyword) {
        if (!this.isInitialized) {
            await this.init();
        }

        try {
            // 创建连接池
            const pool = await mssql.connect(DB_CONFIG);
            
            // 构建查询语句
            const query = `
                SELECT 
                    ID, 
                    Name, 
                    Website, 
                    Tel, 
                    Email, 
                    Address, 
                    QRCode
                FROM 
                    TestTable
                WHERE 
                    Name LIKE @keyword OR 
                    Website LIKE @keyword OR
                    Address LIKE @keyword
                ORDER BY 
                    ID
            `;
            
            // 执行查询
            const result = await pool.request()
                .input('keyword', mssql.NVarChar, `%${keyword}%`)
                .query(query);
            
            // 处理结果
            const records = result.recordset.map(record => ({
                id: record.ID,
                name: record.Name,
                website: record.Website || null,
                phone: record.Tel ? [record.Tel] : [], // 注意：数据库中是Tel字段，前端使用phone
                email: record.Email ? [record.Email] : [],
                address: record.Address || null,
                qrCode: record.QRCode || null
            }));
            
            // 关闭连接池
            await pool.close();
            
            return records;
        } catch (error) {
            console.error('数据库查询失败:', error);
            throw new Error('数据库查询失败，请检查连接配置和网络连接');
        }
    }

    // 获取单张名片
    async getById(id) {
        if (!this.isInitialized) {
            await this.init();
        }

        try {
            const pool = await mssql.connect(DB_CONFIG);
            
            const query = `
                SELECT 
                    ID, 
                    Name, 
                    Website, 
                    Tel, 
                    Email, 
                    Address, 
                    QRCode
                FROM 
                    TestTable
                WHERE 
                    ID = @id
            `;
            
            const result = await pool.request()
                .input('id', mssql.BigInt, id)
                .query(query);
            
            await pool.close();
            
            if (result.recordset.length === 0) {
                return null;
            }
            
            const record = result.recordset[0];
            return {
                id: record.ID,
                name: record.Name,
                website: record.Website || null,
                phone: record.Tel ? [record.Tel] : [],
                email: record.Email ? [record.Email] : [],
                address: record.Address || null,
                qrCode: record.QRCode || null
            };
        } catch (error) {
            console.error('数据库查询失败:', error);
            throw new Error('数据库查询失败');
        }
    }
}

// 导出数据库连接器实例
const dbConnector = new DatabaseConnector();

// 替换原有的apiService
if (typeof window !== 'undefined') {
    window.apiService = {
        search: async (keyword) => {
            try {
                return await dbConnector.search(keyword);
            } catch (error) {
                console.error('搜索失败:', error);
                return [];
            }
        },
        getById: async (id) => {
            try {
                return await dbConnector.getById(id);
            } catch (error) {
                console.error('获取详情失败:', error);
                return null;
            }
        },
        submitReport: async (reportData) => {
            // 错误上报功能需要额外的表结构，暂时使用控制台输出
            console.log('错误上报:', reportData);
            return { success: true, message: '报告提交成功' };
        }
    };
}
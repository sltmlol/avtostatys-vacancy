const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const session = require('express-session');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({
    origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
    credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// Session middleware
app.use(session({
    secret: process.env.SESSION_SECRET || 'secret_key_change_this',
    resave: false,
    saveUninitialized: false,
    cookie: { 
        secure: false,
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000
    }
}));

// Создание пула соединений с MySQL
const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'avtostatys',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Middleware для проверки авторизации
const requireAuth = (req, res, next) => {
    if (req.session.isAdmin) {
        next();
    } else {
        res.status(401).json({ error: 'Не авторизован' });
    }
};

// ============== АВТОРИЗАЦИЯ ==============
app.post('/api/admin/login', async (req, res) => {
    const { login, password } = req.body;
    
    if (login === 'admin' && password === 'admin') {
        req.session.isAdmin = true;
        req.session.adminLogin = login;
        res.json({ success: true, message: 'Вход выполнен успешно' });
    } else {
        res.status(401).json({ success: false, error: 'Неверный логин или пароль' });
    }
});

app.post('/api/admin/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true, message: 'Выход выполнен' });
});

app.get('/api/admin/check', (req, res) => {
    res.json({ isAdmin: !!req.session.isAdmin });
});

// ============== ВАКАНСИИ ==============
// Получить все активные вакансии (для лендинга)
app.get('/api/vacancies', async (req, res) => {
    try {
        const [rows] = await pool.execute(
            'SELECT * FROM vacancies WHERE is_active = TRUE ORDER BY created_at DESC'
        );
        
        const vacancies = rows.map(v => ({
            ...v,
            features: v.features ? v.features.split('|') : []
        }));
        
        res.json(vacancies);
    } catch (error) {
        console.error('Ошибка при получении вакансий:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// Получить все вакансии (для админа)
app.get('/api/admin/vacancies', requireAuth, async (req, res) => {
    try {
        const [rows] = await pool.execute(
            'SELECT * FROM vacancies ORDER BY created_at DESC'
        );
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// Добавить вакансию (только для админа)
app.post('/api/admin/vacancies', requireAuth, async (req, res) => {
    const { title, category, salary, salary_type, short_description, responsibilities, requirements, description } = req.body;
    
    console.log('Получены данные:', req.body);
    
    try {
        // Преобразуем массивы в строки с разделителем |
        const responsibilitiesStr = Array.isArray(responsibilities) ? responsibilities.join('|') : (responsibilities || '');
        const requirementsStr = Array.isArray(requirements) ? requirements.join('|') : (requirements || '');
        
        const [result] = await pool.execute(
            'INSERT INTO vacancies (title, category, salary, salary_type, short_description, responsibilities, requirements, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [title, category || '', salary || '', salary_type || 'мес', short_description || '', responsibilitiesStr, requirementsStr, description || '']
        );
        
        res.json({ 
            success: true, 
            id: result.insertId,
            message: 'Вакансия добавлена'
        });
    } catch (error) {
        console.error('Ошибка при добавлении:', error);
        res.status(500).json({ error: 'Ошибка при добавлении вакансии: ' + error.message });
    }
});

// Обновить вакансию
app.put('/api/admin/vacancies/:id', requireAuth, async (req, res) => {
    const { id } = req.params;
    const { title, category, salary, salary_type, features, description, is_active } = req.body;
    
    try {
        const featuresStr = Array.isArray(features) ? features.join('|') : features;
        
        await pool.execute(
            'UPDATE vacancies SET title=?, category=?, salary=?, salary_type=?, features=?, description=?, is_active=? WHERE id=?',
            [title, category || '', salary || '', salary_type || 'мес', featuresStr || '', description || '', is_active !== undefined ? is_active : true, id]
        );
        
        res.json({ success: true, message: 'Вакансия обновлена' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка при обновлении вакансии' });
    }
});

// Удалить вакансию
app.delete('/api/admin/vacancies/:id', requireAuth, async (req, res) => {
    const { id } = req.params;
    
    try {
        await pool.execute('DELETE FROM vacancies WHERE id = ?', [id]);
        res.json({ success: true, message: 'Вакансия удалена' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка при удалении вакансии' });
    }
});

// ============== ОТКЛИКИ ==============
app.post('/api/responses', async (req, res) => {
    const { vacancy_id, applicant_name, applicant_phone, applicant_message } = req.body;
    
    try {
        const [result] = await pool.execute(
            'INSERT INTO responses (vacancy_id, applicant_name, applicant_phone, applicant_message) VALUES (?, ?, ?, ?)',
            [vacancy_id, applicant_name, applicant_phone, applicant_message || '']
        );
        
        res.json({ success: true, message: 'Отклик отправлен' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка при отправке отклика' });
    }
});

// Получить все отклики (админ)
app.get('/api/admin/responses', requireAuth, async (req, res) => {
    try {
        const [rows] = await pool.execute(`
            SELECT r.*, v.title as vacancy_title 
            FROM responses r 
            LEFT JOIN vacancies v ON r.vacancy_id = v.id 
            ORDER BY r.created_at DESC
        `);
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// ============== КАЛЬКУЛЯТОР ==============
app.post('/api/calculator', async (req, res) => {
    const { vacancy_type, schedule, desired_salary, has_car, phone } = req.body;
    
    try {
        const [result] = await pool.execute(
            'INSERT INTO calculator_requests (vacancy_type, schedule, desired_salary, has_car, phone) VALUES (?, ?, ?, ?, ?)',
            [vacancy_type, schedule, desired_salary, has_car || false, phone]
        );
        
        res.json({ success: true, message: 'Заявка отправлена' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка при отправке заявки' });
    }
});

// Получить заявки калькулятора (админ)
app.get('/api/admin/calculator', requireAuth, async (req, res) => {
    try {
        const [rows] = await pool.execute(
            'SELECT * FROM calculator_requests ORDER BY created_at DESC'
        );
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// ============== ТЕСТОВЫЙ МАРШРУТ ==============
app.get('/api/test', async (req, res) => {
    try {
        const [result] = await pool.execute('SELECT 1 as test');
        res.json({ status: 'ok', database: 'connected', result });
    } catch (error) {
        res.status(500).json({ status: 'error', message: error.message });
    }
});

// Запуск сервера
app.listen(PORT, () => {
    console.log(`\n✅ Сервер запущен на http://localhost:${PORT}`);
    console.log(`📋 Лендинг: http://localhost:${PORT}`);
    console.log(`🔐 Админ-панель: http://localhost:${PORT}/admin.html`);
    console.log(`👤 Логин: admin, Пароль: admin\n`);
    
    // Проверка подключения к БД
    pool.getConnection()
        .then(conn => {
            console.log('✅ Подключение к MySQL успешно установлено');
            conn.release();
        })
        .catch(err => {
            console.error('❌ Ошибка подключения к MySQL:', err.message);
            console.log('   Убедитесь, что MySQL запущен и параметры в .env верны');
        });
});
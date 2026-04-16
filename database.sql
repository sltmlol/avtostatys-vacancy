-- database.sql
CREATE DATABASE IF NOT EXISTS avtostatys;
USE avtostatys;

-- Таблица вакансий
CREATE TABLE IF NOT EXISTS vacancies (
    id INT PRIMARY KEY AUTO_INCREMENT,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(100),
    salary VARCHAR(100),
    salary_type VARCHAR(50) DEFAULT 'мес',
    features TEXT,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Таблица откликов
CREATE TABLE IF NOT EXISTS responses (
    id INT PRIMARY KEY AUTO_INCREMENT,
    vacancy_id INT,
    applicant_name VARCHAR(255) NOT NULL,
    applicant_phone VARCHAR(50) NOT NULL,
    applicant_message TEXT,
    status VARCHAR(50) DEFAULT 'new',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (vacancy_id) REFERENCES vacancies(id) ON DELETE SET NULL
);

-- Таблица для заявок с калькулятора
CREATE TABLE IF NOT EXISTS calculator_requests (
    id INT PRIMARY KEY AUTO_INCREMENT,
    vacancy_type VARCHAR(255),
    schedule VARCHAR(100),
    desired_salary VARCHAR(100),
    has_car BOOLEAN,
    phone VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Добавляем тестовые вакансии
INSERT INTO vacancies (title, category, salary, features, description) VALUES
('Инструктор по вождению (кат. В)', 'СРОЧНО', '60 000', 'Опыт от 3 лет|Наличие ВУ категории В|МКПП / АКПП|Справка об отсутствии судимости', 'Проведение практических занятий по вождению, подготовка курсантов к экзаменам в ГИБДД'),
('Инструктор по вождению (кат. С/Е)', 'ГОРЯЧАЯ', '80 000', 'Опыт работы на грузовом транспорте|Наличие ВУ категории С, Е|Желание работать с новичками', 'Обучение вождению на грузовом транспорте, подготовка к экзаменам'),
('Преподаватель теории ПДД', 'НОВАЯ', '45 000', 'Высшее образование|Опыт преподавания|Умение работать с удаленными группами', 'Проведение лекций по ПДД, разработка учебных материалов'),
('Мастер производственного обучения', '', 'договорная', 'Опыт руководства практикой|Контроль состояния автопарка|Организаторские способности', 'Организация практического обучения, контроль качества подготовки');

-- Создаем пользователя для приложения (измените пароль!)
CREATE USER IF NOT EXISTS 'avtostatys_user'@'localhost' IDENTIFIED BY 'your_password_here';
GRANT ALL PRIVILEGES ON avtostatys.* TO 'avtostatys_user'@'localhost';
FLUSH PRIVILEGES;
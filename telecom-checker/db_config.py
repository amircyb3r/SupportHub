# db_config.py
# اطلاعات اتصال به دیتابیس Postgres
# این فایل رو جدا از app.py نگه داشتیم تا اگه پروژه رو Git گذاشتی،
# بتونی این یکی رو داخل .gitignore بذاری و پسورد لو نره.

DB_CONFIG = {
    "host":     "localhost",
    "port":     5432,
    "dbname":   "postgres",
    "user":     "postgres",
    "password": "Amir7232.",   # پسورد یوزر Postgres‌ت رو اینجا بذار
}

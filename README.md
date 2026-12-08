# AI Project Chat

Внутренний MVP чата для архитектурной студии: сотрудник задает вопрос по объекту обычным текстом, а приложение определяет проект, ищет встроенные документы и формирует справку с проверяемыми источниками.

## Проблема
Рабочая информация о сроках, смете и согласованиях разрознена. MVP показывает, как получить ответ без ручного выбора объекта и без выдачи неподтвержденных фактов.

## Запуск
```bash
npm install
npm run dev
npm run test
npm run lint
npm run build
```

## Настройка OpenAI

Для локального запуска добавьте серверный ключ в `.env.local`:
```bash
OPENAI_API_KEY=
```

В Vercel добавьте `OPENAI_API_KEY` в Settings → Environment Variables для Production и выполните Redeploy последней выкладки. Чат обращается напрямую к OpenAI Responses API. Модель `gpt-4.1-mini` задана в коде. Пока ключ отсутствует или генерация недоступна, чат показывает выдержки из документов.

## Архитектура
- `src/lib/data/projects.ts` — синтетические проекты и текстовые источники.
- `project-resolver.ts` — детерминированное определение объекта до вызова LLM.
- `retrieval.ts` — локальный keyword-retrieval с синонимами, только внутри найденного проекта.
- `src/app/api/chat/route.ts` — Zod-валидация, маршрутизация, генерация и обработка ошибок.
- `citation-validator.ts` — серверная фильтрация ссылок, которые вернула модель.

## Как определяется объект
Запрос нормализуется (регистр, `ё`, пунктуация), затем сравнивается с названием, адресом, типом, площадью и алиасами. Если лидера нет — API просит выбрать одного из кандидатов. Последний resolved-проект хранится в состоянии браузера и используется в следующем вопросе, если пользователь не назвал другой объект.

## Поиск и защита от галлюцинаций
Из документов выбранного объекта выбираются до пяти фрагментов по значимым словам, тегам и небольшому словарю синонимов. Системный промпт запрещает использовать знания вне контекста. После structured output сервер оставляет только sourceId реально переданных документов, удаляет факт без ссылки и сам формирует отображаемые title/date/excerpt.

## Тестовые данные
Все данные полностью синтетические. Вход MVP — текстовый вопрос сотрудника; источники — встроенные текстовые документы. В production данные будут поступать из Google Drive, Bitrix24 и рабочих чатов.

Примеры:
1. `Когда готовы чертежи по квартире на Петровском?` → квартира на Петровском острове, плановая дата 12.09.2026 и риск несогласованных светильников.
2. `Какой сейчас бюджет офиса на Невском?` → офис на Невском проспекте, бюджет берется только из его документов.
3. `Какая модель дивана согласована по квартире на Петровском?` → модель не выбрана; согласован только теплый серый цвет обивки.

## Ограничения MVP
Нет авторизации, загрузки документов, интеграций, истории, CRM, векторного поиска и возможности изменять проектные данные. Если генерация недоступна, чат показывает выдержки из найденных документов выбранного проекта с пометкой о режиме работы. В этом режиме замечание уточняет поиск документов.

## Что было самым сложным
- Определение объекта без ручного выбора.
- Строгое разделение данных разных проектов.
- Контроль источников и отсутствующих сведений.

## Что делать дальше
- Подключить Google Drive и Bitrix24.
- Загружать и разбивать реальные документы.
- Добавить embeddings и pgvector при росте базы.
- Добавить права доступа по сотрудникам и проектам.
- Хранить подтвержденные исправления.
- Создать набор реальных вопросов для оценки точности.
- Считать время, сэкономленное сотрудникам.
This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

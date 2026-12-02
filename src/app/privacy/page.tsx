import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Политика конфиденциальности — JOL • Almaty",
  description: "Политика конфиденциальности Telegram Mini App JOL • Almaty",
};

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-[640px] px-5 py-8 text-[var(--text-primary)]">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            JOL • Almaty
          </span>
          <h1 className="mt-3 text-[22px] font-semibold tracking-[-0.02em]">
            Политика конфиденциальности
          </h1>
          <p className="mt-1 text-[12px] text-[var(--text-tertiary)]">
            Последнее обновление: 2026
          </p>
        </div>

        <Link
          href="/"
          className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-[12px] font-medium text-[var(--text-primary)] transition-opacity hover:opacity-80"
        >
          ← В приложение
        </Link>
      </div>

      <div className="space-y-4 rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
        <section className="space-y-1.5">
          <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
            1. Какие данные используются
          </h2>
          <p>
            JOL • Almaty — это сервис подбора автобусных маршрутов по Алматы в
            формате Telegram Mini App. Для работы приложения используются:
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong className="text-[var(--text-primary)]">
                Координаты геолокации (GPS)
              </strong>{" "}
              — только с вашего разрешения и исключительно в момент построения
              маршрута и определения ближайшей остановки.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                Сохранённые точки, настройки темы и личные отметки загруженности
                салонов
              </strong>{" "}
              — хранятся локально в вашем браузере или в вашем личном{" "}
              <code className="text-[12px] text-[var(--text-primary)]">
                Telegram CloudStorage
              </code>
              .
            </li>
          </ul>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
            2. Хранение и передача третьим лицам
          </h2>
          <p>
            Приложение не ведёт собственную базу персональных данных, не
            собирает номер телефона, имя или переписку Telegram и не продаёт
            данные третьим лицам.
          </p>
          <p>
            Координаты и поисковые запросы адресов передаются на серверные API
            маршрутизации и карт (Google Maps Platform, OpenStreetMap, Gemini
            API) исключительно для расчёта времени в пути, оценки пробок и
            формирования коротких подсказок по маршруту.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
            3. Управление данными и удаление
          </h2>
          <p>
            Вы можете в любой момент удалить сохранённые точки внутри
            приложения, отозвать доступ к геолокации в настройках Telegram или
            браузера, либо очистить данные веб-приложения.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
            4. Контакты
          </h2>
          <p>
            По вопросам конфиденциальности обращайтесь через официального бота{" "}
            <strong className="text-[var(--text-primary)]">
              @jol_almaty_bot
            </strong>{" "}
            в Telegram.
          </p>
        </section>
      </div>
    </main>
  );
}

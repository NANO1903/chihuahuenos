"use client";
import Image from "next/image";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import logo from "../public/chihuahuenos.svg";
import wordmark from "../public/chihuahuenos-logotipo.svg";
import {
  ApiError,
  clearRecovery,
  hasSessionToken,
  read,
  resetSessionToken,
  write,
} from "../lib/api";
import type { Account } from "../lib/contracts";
import { copy, label } from "../lib/es-MX";
import { safeReturn, staffRole } from "../lib/policy";
import { Auth, type AuthMode } from "./auth";
import { CartPage, TripDetail } from "./booking";
import { PublicCatalogue } from "./catalogue-public";

import { Profile } from "./profile";
import {
  HistoryPage,
  PurchaseList,
  PurchasePage,
  TicketPage,
} from "./purchases";
import { Empty, Feedback, Heading, useWork } from "./ui";
import { OperationBreadcrumbs, operationAreas } from "./operations-navigation";

export type View =
  | "catalogue"
  | "trip"
  | "signin"
  | "register"
  | "password"
  | "cart"
  | "tickets"
  | "purchase"
  | "ticket"
  | "history"
  | "profile"
  | "operations"
  | "trips"
  | "routes"
  | "states"
  | "route"
  | "staff-trip"
  | "new-trip"
  | "reviews"
  | "people"
  | "member"
  | "forbidden"
  | "unavailable";
type Props = {
  view: View;
  id?: string;
  account: Account | null;
  path: string;
  query: Record<string, string | undefined>;
};
const customerLinks = [
  ["/cuenta/carrito", copy.cart],
  ["/cuenta/boletos", copy.tickets],
  ["/cuenta/viajes", copy.history],
  ["/cuenta/informacion", copy.profile],
];
const Operations = dynamic(() =>
  import("./operations").then((module) => module.Operations),
);
const Reviews = dynamic(() =>
  import("./operations").then((module) => module.Reviews),
);
const RouteDetail = dynamic(() =>
  import("./operations").then((module) => module.RouteDetail),
);
const StaffCatalogue = dynamic(() =>
  import("./operations").then((module) => module.StaffCatalogue),
);
const StaffTripPage = dynamic(() =>
  import("./operations").then((module) => module.StaffTripPage),
);
const People = dynamic(() =>
  import("./people").then((module) => module.People),
);
const StaffProfile = dynamic(() =>
  import("./people").then((module) => module.StaffProfile),
);
const authModes: Partial<Record<View, AuthMode>> = {
  signin: "signin",
  register: "register",
  password: "password",
};
export function Application({
  view,
  id,
  account: serverAccount,
  path,
  query,
}: Props) {
  const [account, setAccount] = useState(serverAccount);
  const [passwordReady, setPasswordReady] = useState(false);
  const [expired, setExpired] = useState(false);
  const router = useRouter(),
    work = useWork();
  const returnTo = safeReturn(query.volver);
  useEffect(() => {
    if (serverAccount) {
      setAccount(serverAccount);
      setExpired(false);
    } else if (view !== "password") setAccount(null);
  }, [serverAccount, view]);
  useEffect(() => {
    if (view === "password") setPasswordReady(hasSessionToken());
  }, [view]);
  useEffect(() => {
    const expire = () => {
      setAccount(null);
      setPasswordReady(false);
      clearRecovery();
      setExpired(true);
      if (path.startsWith("/cuenta") || path.startsWith("/operacion"))
        router.replace(
          "/ingresar?volver=" +
            encodeURIComponent(path + window.location.search),
        );
    };
    const recheck = () => {
      void read<Account>("/me")
        .then((result) => {
          setAccount(result.data);
          router.refresh();
        })
        .catch(() => router.refresh());
    };
    window.addEventListener("chihuahua:session-expired", expire);
    window.addEventListener("chihuahua:permissions-changed", recheck);
    return () => {
      window.removeEventListener("chihuahua:session-expired", expire);
      window.removeEventListener("chihuahua:permissions-changed", recheck);
    };
  }, [path, router]);
  useEffect(() => {
    if (path !== "/")
      document.getElementById("contenido")?.focus({ preventScroll: true });
  }, [path]);
  const end = () => {
    setAccount(null);
    setPasswordReady(false);
    resetSessionToken();
    clearRecovery();
  };
  const isAdmin = account?.roles.includes("Admin") ?? false;
  const inOperations = path.startsWith("/operacion");
  const links = account?.passwordChangeRequired
    ? []
    : account?.roles.includes("Client")
      ? customerLinks
      : account && staffRole(account.roles)
        ? operationAreas(isAdmin).map(({ href, title }) => [href, title])
        : [];
  const inWorkspace = path.startsWith("/cuenta") || inOperations;
  const navigation = links.length > 0 && (
    <nav
      className={inWorkspace ? "work-nav" : "header-nav"}
      aria-label={
        account?.roles.includes("Client") ? copy.accountNav : copy.staffNav
      }
    >
      {links.map(([href, title]) => (
        <Link
          key={href}
          href={href}
          aria-current={
            path === href
              ? "page"
              : path.startsWith(href + "/")
                ? inOperations
                  ? "location"
                  : "page"
                : undefined
          }
        >
          {title}
        </Link>
      ))}
    </nav>
  );
  function render() {
    const authMode = authModes[view];
    if (authMode)
      return (
        <Auth
          mode={authMode}
          returnTo={returnTo}
          passwordReady={passwordReady}
          onSignIn={(value) => {
            setAccount(value);
            setPasswordReady(value.passwordChangeRequired);
            setExpired(false);
          }}
          onPasswordComplete={(value) => {
            setAccount(value);
            setPasswordReady(false);
          }}
        />
      );
    if (view === "catalogue") return <PublicCatalogue filters={query} />;
    if (view === "trip" && id)
      return <TripDetail key={id} id={id} account={account} />;
    if (view === "forbidden" || view === "unavailable")
      return (
        <>
          <Heading
            title={view === "forbidden" ? copy.forbidden : copy.unavailable}
          />
          <Link href="/">{copy.home}</Link>
        </>
      );
    if (!account || account.passwordChangeRequired)
      return (
        <>
          <Heading title={copy.auth.signInRequired} />
          <Link href={"/ingresar?volver=" + encodeURIComponent(path)}>
            {copy.signIn}
          </Link>
        </>
      );
    if (
      (path.startsWith("/cuenta") && !account.roles.includes("Client")) ||
      (path.startsWith("/operacion") && !staffRole(account.roles)) ||
      (view === "people" && !account.roles.includes("Admin")) ||
      (view === "member" && !account.roles.includes("Admin"))
    )
      return (
        <>
          <Heading title={copy.forbidden} />
          <Link href="/">{copy.home}</Link>
        </>
      );
    switch (view) {
      case "cart":
        return <CartPage key={account.id} account={account} />;
      case "tickets":
        return <PurchaseList key={account.id} />;
      case "purchase":
        return (
          id && (
            <PurchasePage
              id={id}
              key={id}
              confirmed={query.compra === "confirmada"}
            />
          )
        );
      case "ticket":
        return id && <TicketPage id={id} key={id} />;
      case "history":
        return (
          <HistoryPage
            scope={query.vista === "historial" ? "history" : "upcoming"}
          />
        );
      case "profile":
        return (
          <Profile
            key={account.id}
            account={account}
            onAccount={setAccount}
            onExit={end}
          />
        );
      case "operations":
        return <Operations isAdmin={isAdmin} />;
      case "trips":
      case "routes":
      case "states":
        return <StaffCatalogue view={view} key={view} />;
      case "route":
        return id && <RouteDetail key={id} id={id} />;
      case "staff-trip":
        return <StaffTripPage id={id} key={id} />;
      case "new-trip":
        return <StaffTripPage key="new" />;
      case "reviews":
        return <Reviews key={account.id} />;
      case "people":
        return <People />;
      case "member":
        return id && <StaffProfile id={id} key={id} />;
      default:
        return <Empty>{copy.notFound}</Empty>;
    }
  }
  return (
    <div className="app">
      <a className="skip-link" href="#contenido">
        {copy.skip}
      </a>
      <header className="site-header no-print">
        <div className="header-wrap">
          <Link className="brand" href="/">
            <Image
              className="brand-mark"
              src={logo}
              width={45}
              height={34}
              unoptimized
              alt=""
            />
            <Image
              className="brand-wordmark"
              src={wordmark}
              alt={copy.brand}
              loading="eager"
              unoptimized
            />
          </Link>
          <nav className="header-nav" aria-label={copy.nav}>
            <Link
              className="header-browse"
              aria-current={path === "/" ? "page" : undefined}
              href="/"
            >
              {copy.browse}
            </Link>
            {!inWorkspace && navigation && (
              <Link
                className="button header-entry"
                href={
                  account?.roles.includes("Client")
                    ? "/cuenta/carrito"
                    : "/operacion"
                }
              >
                {account?.roles.includes("Client")
                  ? copy.accountNav
                  : copy.staffNav}
              </Link>
            )}
            {account?.roles.includes("Client") &&
              !account.passwordChangeRequired && (
                <Link
                  className="button header-cart"
                  href="/cuenta/carrito"
                  aria-label={copy.cart}
                  aria-current={path === "/cuenta/carrito" ? "page" : undefined}
                >
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M2 3h3l2.5 12h11l3-8H6" />
                    <circle cx="9" cy="20" r="1" />
                    <circle cx="18" cy="20" r="1" />
                  </svg>
                </Link>
              )}
            {!account && view !== "password" && (
              <Link
                className="button primary"
                href={
                  "/ingresar" +
                  (safeReturn(path) && path !== "/"
                    ? "?volver=" + encodeURIComponent(path)
                    : "")
                }
              >
                {copy.signIn}
              </Link>
            )}
          </nav>
          {account && (
            <div className="session">
              <span>
                {account.fullName}
                <small>
                  {label(
                    account.roles.includes("Admin")
                      ? "Admin"
                      : account.roles[0],
                  )}
                </small>
              </span>
              <button
                type="button"
                className="header-signout"
                disabled={work.busy}
                onClick={() =>
                  void work.run(async () => {
                    try {
                      await write("/session", "DELETE");
                    } catch (error) {
                      if (!(error instanceof ApiError) || error.status !== 401)
                        throw error;
                    }
                    end();
                    router.replace("/");
                    router.refresh();
                  })
                }
              >
                {copy.signOut}
              </button>
            </div>
          )}
        </div>
      </header>
      {inWorkspace && view !== "operations" && links.length > 0 && (
        <div className="workspace-tabs no-print">{navigation}</div>
      )}
      <main
        key={path + ":" + view}
        className={
          "content page-motion " + (inWorkspace ? "workspace" : "public")
        }
      >
        <Feedback
          error={work.error}
          notice={expired ? copy.auth.sessionExpired : undefined}
        />
        {inOperations &&
          account &&
          !account.passwordChangeRequired &&
          staffRole(account.roles) && (
            <OperationBreadcrumbs view={view} path={path} />
          )}
        {render()}
      </main>
      <footer className="site-footer no-print">
        <div className="footer-wrap">
          <Image
            className="brand-wordmark"
            src={wordmark}
            alt={copy.brand}
            unoptimized
          />
        </div>
      </footer>
    </div>
  );
}

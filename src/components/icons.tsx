import { SvgIcon, type SvgIconProps } from "@mui/material";

/**
 * The few icons the admin needs, as 24×24 outlines drawn with the current text colour. Kept here so the app doesn't
 * need an icon package. They are decoration: the control around an icon always has its own text or label.
 */
function outline(path: string) {
  return function Icon(props: SvgIconProps) {
    return (
      <SvgIcon {...props}>
        <path
          d={path}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </SvgIcon>
    );
  };
}

export const WalletIcon = outline("M4 8h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8ZM4 8l12-4v4M16 14h.01");
export const MenuIcon = outline("M4 6h16M4 12h16M4 18h16");
export const CollapseIcon = outline("M4 5h16v14H4zM9.5 5v14M16.5 9.5 14 12l2.5 2.5");
export const ExpandIcon = outline("M4 5h16v14H4zM9.5 5v14M14 9.5l2.5 2.5-2.5 2.5");
export const SearchIcon = outline("M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4");
export const FilterIcon = outline("M4 6h16M7 12h10M10 18h4");
export const BackIcon = outline("M19 12H5M11 6l-6 6 6 6");

export const LightIcon = outline(
  "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4",
);
export const DarkIcon = outline("M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z");

export const EnterFullScreenIcon = outline("M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5");
export const ExitFullScreenIcon = outline("M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5");

export const DashboardIcon = outline("M4 4h7v8H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 14h7v6H4z");
export const ReportIcon = outline("M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6");
export const AlertsIcon = outline("M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 21h4");
export const ApprovalsIcon = outline("M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6zM9 12l2 2 4-4");
export const PendingIcon = outline("M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2");
export const FlagIcon = outline("M6 21V4h11l-2 4 2 4H6");
export const PriceTagIcon = outline("M4 4h8l8.5 8.5-8 8L4 12zM8.5 8.5h.01");
export const CustomersIcon = outline(
  "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM3 20c0-3.5 2.5-5.5 6-5.5s6 2 6 5.5M16 4.5a3.5 3.5 0 0 1 0 6M18 15c2 .8 3 2.5 3 5",
);
export const TransactionsIcon = outline("M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4");
export const LedgerIcon = outline(
  "M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 17.5A1.5 1.5 0 0 1 6.5 16H19M9 8h6M9 11.5h6",
);
export const BannersIcon = outline("M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5M15.5 9h.01");
export const ServicesIcon = outline("M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z");
/** A bill with a torn edge. */
export const BillersIcon = outline("M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6");
export const RewardsIcon = outline(
  "M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-4 0-5-4-2.5-4S12 7 12 7ZM12 7c4 0 5-4 2.5-4S12 7 12 7Z",
);
export const SearchItemsIcon = outline("M4 6h16M4 11h7M4 16h6M15.5 18a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM21 20l-3-3");
/** A bank building: columns under a roof (BO4 bank check). */
export const BankIcon = outline("M3 10 12 4l9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18");
export const PaymentsIcon = outline("M3 6h18v12H3zM3 10h18M7 15h3");
export const UsersIcon = outline("M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM5 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5");
export const AuditIcon = outline("M8 5H5v16h14V5h-3M8 3h8v4H8zM8.5 14l2.5 2.5 4.5-5");

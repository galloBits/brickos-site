import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { AGENT_MONTHLY_PRICE_CENTS } from "@/lib/catalog";
import { COUNTY_COUNT, COVERAGE } from "@/lib/parcel-coverage";
import { FREE_ROWS, REPEAT_DAYS, TRIAL_DAYS } from "@/lib/free-search";

export const metadata: Metadata = { title: "County Scraper Terms of Use — BrickOS" };

const price = `$${AGENT_MONTHLY_PRICE_CENTS / 100}`;
const states = Object.values(COVERAGE).map((s) => s.name).join(", ");

export default function CountyScraperTermsPage() {
  return (
    <LegalPage
      title="County Scraper Terms of Use"
      updated="December 2026"
      intro="These terms cover County Scraper, including its free search and free trial. They add to the BrickOS Terms of Use, which also apply. If the two conflict about County Scraper, these terms control."
      links={[
        { href: "/county-scraper/privacy", label: "County Scraper Privacy Policy" },
        { href: "/terms", label: "BrickOS Terms of Use" },
      ]}
      sections={[
        {
          title: "What County Scraper does",
          body: [
            `County Scraper searches property records that state and county governments publish online, and lists owners matching the lead type you choose. It currently covers ${COUNTY_COUNT} counties in these states: ${states}. Coverage can change when a government changes or stops publishing its records.`,
            "We are not a government agency, and no county or state endorses this service.",
          ],
        },
        {
          title: "Accuracy of records",
          body: [
            "Records come from government sources and may be out of date, incomplete, or wrong. Lead types such as “estate” or “long hold” are matched automatically from the text and dates in those records. A match does not mean an owner has died, wants to sell, or is in financial difficulty.",
            "Verify ownership and any other important detail with the county or a title company before you contact an owner or make an offer.",
          ],
        },
        {
          title: "Free search conditions",
          body: [
            `The free search is for visitors located outside the covered states (${states}). If you are in one of those states, you need a paid plan to search.`,
            "To confirm where you are, we check the location of your internet connection and ask your permission to read your device's location. Both must show you outside the covered states. If we can't confirm it, the free search isn't available. Don't use a VPN, a false location, or any other method to get around this check.",
            `You get one free search per internet connection every ${REPEAT_DAYS} days. It shows up to ${FREE_ROWS} owners and does not include export. A search that fails or finds no owners doesn't count. People who share a connection share the limit, and we also cap the total number of free searches a day.`,
          ],
        },
        {
          title: "Free trial conditions",
          body: [
            `The ${TRIAL_DAYS}-day free trial is for new customers located outside the covered states, using the same location check. It is limited to one per customer, and isn't available to anyone who has had a BrickOS subscription or trial before. It covers County Scraper only.`,
            `You need a BrickOS account and a payment card. You aren't charged when the trial starts. When the ${TRIAL_DAYS} days end, the trial becomes a monthly subscription and your card is charged ${price}, plus any applicable taxes, then the same each month until you cancel.`,
            "To avoid being charged, cancel from the Manage Billing button on your dashboard before the trial ends. The end date is shown at checkout and on your dashboard. If you cancel during the trial, you keep access until it ends.",
            "We may end the offer at any time. If you've already started a trial, it will still run its full length unless you break these terms.",
          ],
        },
        {
          title: "How you may use the results",
          body: [
            "You may use results to research property and contact owners for your own business. You may not resell or republish them as a list or database, or use automated tools to pull them in bulk.",
            "County Scraper is not a consumer reporting agency and its results are not consumer reports under the Fair Credit Reporting Act. Don't use them to decide whether someone qualifies for credit, insurance, employment, housing, or a tenancy.",
            "You are responsible for following the laws that apply to your outreach, including Do Not Call and telemarketing rules, CAN-SPAM, fair housing laws, state licensing and wholesaling rules, and any state limits on commercial use of public records. Don't use results to harass, threaten, or mislead anyone. Take particular care when contacting families of someone who has died.",
          ],
        },
        {
          title: "Changes and suspension",
          body: [
            "We may limit or suspend access if someone misuses the service or puts too much load on government servers. We may update these terms, and will tell subscribers by email or in the app before a material change takes effect.",
          ],
        },
      ]}
    />
  );
}

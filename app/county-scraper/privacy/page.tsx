import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { REPEAT_DAYS } from "@/lib/free-search";

export const metadata: Metadata = { title: "County Scraper Privacy Policy — BrickOS" };

export default function CountyScraperPrivacyPage() {
  return (
    <LegalPage
      title="County Scraper Privacy Policy"
      updated="December 2026"
      intro="This policy explains how County Scraper handles information about the people who use it and the property owners who appear in its results. It adds to the BrickOS Privacy Policy, which also applies."
      links={[
        { href: "/county-scraper/terms", label: "County Scraper Terms of Use" },
        { href: "/privacy", label: "BrickOS Privacy Policy" },
      ]}
      sections={[
        {
          title: "Your location",
          body: [
            "The free search and free trial are only for people outside the states we cover. To check this, we estimate your state or country from your IP address whenever you open the County Scraper page.",
            "When you start a free search or trial, your browser also asks your permission to share your device's location. If you agree, it is sent to our server, compared with state borders, and discarded. We don't save it or share it with anyone. If you refuse, you can still subscribe to a paid plan.",
          ],
        },
        {
          title: "Limiting free searches",
          body: [
            `We keep your IP address and the time of your free search so we can limit free searches to one every ${REPEAT_DAYS} days and prevent abuse. We don't keep the county you searched with that record.`,
          ],
        },
        {
          title: "Your searches",
          body: [
            "When you search, our server sends the county and lead type to the government system that holds the records. We don't send your name, email address, IP address, or location with it.",
            "Results are shown in your browser. We don't keep a list of your results unless you add owners to another BrickOS tool, such as Follow-Up Clock, which saves them in your account. Our servers may briefly keep copies of government records to speed up repeated searches.",
          ],
        },
        {
          title: "Free trial and billing",
          body: [
            "Stripe handles your card details when you start a trial or subscription. We receive your plan, status, and billing dates, but never your full card number. We use your account history to check that you haven't had a trial or subscription before, and your email address to remind you before a trial ends.",
          ],
        },
        {
          title: "If you are a property owner",
          body: [
            "County Scraper shows information that governments publish about property: owner name, property and mailing address, assessed value, last sale, and land use. Where a county marks a record as confidential in the data we read, we leave it out.",
            "We don't control these public records. To correct or restrict a record, contact the county that publishes it, often the assessor or appraisal district. If you have a concern about how your information appears here, email us and we'll review it.",
          ],
        },
        {
          title: "Changes",
          body: [
            "We may update this policy. If a change is material, we'll tell subscribers by email or in the app. The date at the top shows when it was last updated.",
          ],
        },
      ]}
    />
  );
}

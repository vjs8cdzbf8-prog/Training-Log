# Setting up the Coach

The Coach tab lets you chat with Claude about your training. Claude reads your
training sheet, can analyse your latest session and can set your next workout
in the sheet. It runs through a small Google Apps Script of your own, so your
Claude API key never ends up in this (public) repository or in the app.

You only need to do this once.

## 1. Get a Claude API key

1. Go to the Claude Console (platform.claude.com) and sign in or create an account.
2. Add credit under **Billing** (the minimum is $5).
3. Under **API keys**, create a key and copy it. You'll only see it once.

## 2. Create the coach script

1. Go to script.google.com and click **New project**. Name it "Training coach".
2. Delete what's in `Code.gs` and paste the whole of `apps-script/coach.gs`.
3. Click the gear icon (**Project Settings**), scroll to **Script properties** and add:

   | Property | Value |
   |---|---|
   | `ANTHROPIC_API_KEY` | your API key from step 1 |
   | `ACCESS_CODE` | a code of your choice, like a password |
   | `SHEET_ID` | `16L6EftBHtw_0AiWbxQ086SfcXADzF7kN9cIeYyD6T5Y` (your training sheet) |
   | `MONTHLY_LIMIT_USD` | optional, default `3` |
   | `MODEL` | optional, default `claude-sonnet-5-5` |

4. Click **Deploy → New deployment**, choose type **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Click **Deploy**, allow the permissions it asks for (it needs your sheet and
   to connect to an external service, the Claude API), and copy the **Web app URL**
   ending in `/exec`.

## 3. Connect the app

In the app, open **Settings**, fill in **Coach script link** (the `/exec` URL)
and **Coach access code**, and tap **Connect coach**. Then open the **Coach** tab.

## Costs

With Claude Sonnet 5.5, one coaching chat costs roughly $0.05–0.15. The script
keeps a running total per month and stops once `MONTHLY_LIMIT_USD` is reached.
The Coach tab shows how much of the limit you've used.

## Changing how the coach talks

Add a tab called **Coach** to your training sheet. Every line in column A is an extra instruction the coach follows, for example "Always answer in Dutch". No need to redeploy for that.

## Updating the script

After changing `coach.gs`, use **Deploy → Manage deployments → Edit → Version: New version**
so the same URL keeps working.

## New exercises

Ask the coach for a new exercise and it adds it to the **Weights plan** tab, with its
how-to guide and muscles in the **Exercise info** tab (created automatically). The app
reads that tab through the coach script, so the Guide button and the body figure work
for new exercises too.

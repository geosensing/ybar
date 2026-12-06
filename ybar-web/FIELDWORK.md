# From a Visit List to a Reviewed Observation

A **job** groups a study's visits under one pay rate and set of dates. A **task** is one visit that one worker can claim. Prepare the list of visits before opening the job to workers. When revisiting a site at two times, give each visit its own row.

## Post the Visits

In **Jobs → Create Job**, enter the instructions, pay per task, number of tasks planned, maximum per worker, and job dates. Open the job and choose **Upload CSV**. For example, the following file describes two visits in Delhi. Set the job dates to include the dates you intend to use.

```csv
title,latitude,longitude,location_name,date,start_time,end_time,description
Stop 1,28.60000,77.21000,North entrance,2027-01-12,09:00,09:15,Record the meter reading in dBA and photograph the display. Use Delhi local time.
Stop 2,28.60001,77.21000,South entrance,2027-01-12,09:15,09:30,Record the meter reading in dBA and photograph the display. Use Delhi local time.
```

The importer requires latitude and longitude. Give times in the study's local time and name the time zone in the instructions. Workers see the schedule you supplied. The app checks the job date range at assignment and leaves observation timing to the worker and reviewer.

Compare the number of tasks created with the number of visits in your file. The importer can accept valid rows from a file that also contains invalid coordinates. Upload only the missing visits after correcting them. Uploading the same file twice creates another set of tasks.

## Complete a Visit

Open the team's HTTPS site in Chrome on Android, install it from the browser menu, and sign in. In **Browse Jobs**, check the place, schedule, instructions, and pay before selecting **Accept Task**. Find the assignment in **My Tasks**.

At the site, enter the observation and attach the requested evidence. For the meter survey above, type the reading with its units and attach the photo. The task accepts up to ten JPEG, PNG, GIF, MP4, MOV, or AVI files, up to 10 MiB per file. Keep the page open and connected until **Submit Task** returns you to **My Tasks**. Reopen the task and check for **submitted** before leaving. Closing the page discards an unsent note.

## Review and Pay

Open **Review Tasks**, select the submission, and compare the note and attachments with the instructions. A photo of a meter can document the displayed value. The task coordinates tell you where the worker was asked to go. If proof of presence matters, arrange an independent check of where and when the observation was made.

Approve or reject the submission and optionally rate the worker from 1 to 5. Approval credits points and creates a pending payment. After paying the worker through your payment service, use **Payments → Mark Paid**. The worker's **Total Paid** shows payments the administrator has marked paid.

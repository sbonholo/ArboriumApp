# Draft: privacy wording for reading tree photos

Two statements here are true only once the server part is set up as written, and must be checked on the real server before publishing:
that we do not store the photo, and how requests are counted. "Does not train" and "30 days" come from Anthropic's pages, not from us.

Draft only. Nothing here is live. It applies from the version that turns `identifyUrl` on, and every item has to be in place first.
Based on: Anthropic's API terms pages read on Jan 1, 2027 (API inputs deleted within 30 days, longer if the law requires it or if
flagged as misuse; not used for training without permission), Apple's rule 5.1.2(i) (say which outside AI gets the data and ask first)
and Anthropic's guidance for products that people under 18 may use (say it is AI; say how children's privacy law is followed).

## 1. Privacy policy (www/privacy.html)

**What stays on your device** (replaces the section)
> Your steward name, your trees and their positions, your Leaves and your history are saved only on your own device. Your tree photos are
> saved there too. They leave it only if you turn on photo reading (see below) or share a card yourself. There are no accounts. [rest unchanged]

**Reading your tree photos with AI** (new section)
> If you agree, Arborium sends each tree photo you take to our server, which passes it to Anthropic, a company whose AI model Claude makes
> a best guess of the tree's name and size. We ask before the first photo is sent, and you can turn this off at any time on the You tab. Without it, you choose the species and
> size yourself.
>
> Only the photo is sent: no name, no location and no identifier. The photo's hidden details, such as where it was taken, are removed first.
> Please keep people out of the picture.
>
> We do not store the photo. To prevent abuse, we count requests per internet connection, using a scrambled code that changes every day and that we use for nothing else. Anthropic
> deletes the photo within 30 days, unless the law requires longer or it is flagged as misuse, and does not use it to train its models.
> The answer is a machine's guess and can be wrong.

**Camera** (replaces the last sentence)
> The photo is stored on your device. It is sent for reading only if you have agreed to it.

**What we do not do**: unchanged. **Children** (addition)
> Photo reading gives only a tree's name and size, never a conversation. We follow the US children's privacy law (COPPA) by not directing the app at children
> under 13 and not knowingly collecting their information.

Change the effective date. S should read this; a lawyer's look is sensible because photos can show people.

## 2. In the app
- First photo: the question in `askStep` (`www/js/capture.js`). Done, off until `identifyUrl` is set.
- iPhone camera text (`Info.plist`, NSCameraUsageDescription):
  > Arborium uses the camera to photograph the tree you are registering. If you agree, the photo is sent to be read by AI, which guesses the tree's name and size. Otherwise it stays on your device.
- Store description, "Private by design":
  > No account, no ads, no tracking. Your trees and Leaves stay on your device. Photos are read by AI only if you agree.
- Review notes for Apple: say that the question appears after the first photo, and that "No" leaves everything working.

## 3. Store answers (S confirms; the forms are S's statements)
| | Today | With photo reading |
|---|---|---|
| Apple, App Privacy | Precise location | add Photos or Videos: App Functionality, not linked to the user, not used for tracking |
| Google, Data safety | Precise location: collected, not shared | add Photos: collected, optional, App functionality, not shared (Anthropic works for us as a service provider), encrypted in transit |
| Google, target audience | 13 and over | no change |
| Age ratings | Apple 4+, Google Everyone | answer any question about AI features truthfully when the forms ask; no chat and no generated pictures |

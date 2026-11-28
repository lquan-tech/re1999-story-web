#!/usr/bin/env python3
"""
Build complete Vietnamese translation for Prologue Chapter 301 ("Đây Là Ngày Mai")
into wiki-data/i18n/vi/301.json, update wiki-data/i18n/vi/_status.json,
and set hasVi/titleVi/synopsisVi in wiki-data/story_index.json.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

CHAPTER_ID = "301"
TITLE_VI = "Đây Là Ngày Mai"
SYNOPSIS_VI = "1966 · Cơn Bão sắp ập đến."

UNIT_TITLES_VI: dict[str, str] = {
    "Rock 'n' Roll Radio": "Đài Phát Thanh Rock 'n' Roll",
    "King's Trail": "Con Đường Vua",
    "Teleport": "Dịch Chuyển",
    "Invisible Pirate": "Hải Tặc Tàng Hình",
    "The Storm Overture": "Khúc Dạo Đầu Cơn Bão",
    "The Living Past": "Quá Khứ Đang Sống",
}

CHOICES_VI: dict[str, str] = {
    "Where ... are we?": "Chúng ta... đang ở đâu vậy?",
    "Are you talking to ME?": "Cô đang nói chuyện với TÔI sao?",
    "But ... why me?": "Nhưng... sao lại là tôi?",
    "I see.": "Tôi hiểu rồi.",
    "Pick up the records.": "Nhặt những chiếc đĩa than lên.",
    "Give her something": "Đưa cho cô ấy một thứ",
}

SPEAKERS_VI: dict[str, str] = {
    "Regulus": "Regulus",
    "APPLe": "APPLe",
    "Male Investigator": "Điều Tra Viên Nam",
    "Female Investigator": "Điều Tra Viên Nữ",
    "Sonetto": "Sonetto",
    "Vertin": "Vertin",
    '"Teleport"': '"Dịch Chuyển"',
    "The Manus Disciple": "Môn Đồ Trọng Tổ",
    "The Manus Believer": "Tín Đồ Trọng Tổ",
    "Newsboy": "Cậu Bé Bán Báo",
    "Rockin' Girl": "Cô Gái Rock 'n' Roll",
    "???": "???",
}

SECTIONS_VI: dict[str, str] = {
    "ENTER VERTIN": "NHẬP TÊN VERTIN",
    "ENTER OTHER NAME": "NHẬP TÊN KHÁC",
    "NEXT SCENE": "CHUYỂN CẢNH",
    "COMBAT": "CHIẾN ĐẤU",
}

LINES_VI: dict[str, str] = {
    # 30101 · Rock 'n' Roll Radio
    "IT ELUDED US THEN, BUT THAT'S NO MATTER—TOMORROW WE WILL RUN FASTER,": "KHI ẤY NÓ ĐÃ VỤT KHỎI TAY TA, NHƯNG CHẲNG HỀ CHI — NGÀY MAI TA SẼ CHẠY NHANH HƠN,",
    "STRETCH OUT OUR ARMS FARTHER....AND ONE FINE MORNING———": "VƯƠN DÀI CÁNH TAY HƠN NỮA.... VÀ VÀO MỘT BUỔI SÁNG ĐẸP TRỜI———",
    "SO WE BEAT ON, BOATS AGAINST THE CURRENT, BORNE BACK CEASELESSLY INTO THE PAST.": "VÀ THẾ LÀ TA VẪN CHÈO CHỐNG, NHƯ NHỮNG CON THUYỀN NGƯỢC DÒNG, KHÔNG NGỪNG BỊ CUỐN TRỞ VỀ QUÁ KHỨ.",
    "— FRANCIS SCOTT KEY FITZGERALD": "— FRANCIS SCOTT KEY FITZGERALD",
    'It\'s raining.No,it is not.It\'s the "Storm."The "Storm" is coming.': 'Trời đang mưa. Không, không phải đâu. Là "Cơn Bão". "Cơn Bão" sắp ập đến rồi.',
    "It's raining.": "Trời đang mưa.",
    "No,": "Không,",
    "it is not.": "không phải đâu.",
    'It\'s the "Storm."': 'Là "Cơn Bão".',
    'The "Storm" is coming.': '"Cơn Bão" sắp ập đến.',
    "NEWTON STREET": "PHỐ NEWTON",
    "Aha ... Are you feeling seasick?Open your eyes, followers!It's 12 at noon and the rocking APPLe is welcoming the most unwelcome visitors ...I'll hold of you a public hearing!You stalkers, stalking me the Pirate for days.Get ready to be shocked away by the rock'n'rolling coasters night and day!Now, listen to Radio APPLe, come with me! Let's count down to ecstasy!Three!Two!One!Say your names, you British government stooges!Say your names, you Manus Vindictae robbers!You banned music?You robbed traders?Our lips are sealed and we wanderedbut nothing's gonna changeour love for freedom ever!": (
        "Aha... Say sóng rồi hả? Mở to mắt ra đi nào, các tín đồ!\n"
        "12 giờ trưa rồi, và con tàu APPLe cuồng nhiệt đang chào đón những vị khách không mời mà tới nhất...\n"
        "Ta sẽ mở một phiên điều trần công khai cho lũ các ngươi! Lũ bám đuôi, rình rập Hải Tặc này suốt bao ngày qua.\n"
        "Chuẩn bị đón nhận cơn địa chấn rock 'n' roll quay cuồng ngày đêm đi nhé!\n"
        "Nào, hãy lắng nghe Đài APPLe, cùng hòa nhịp với ta! Cùng đếm ngược đến cực khoái nào!\n"
        "Ba! Hai! Một!\n"
        "Xưng danh đi, lũ tay sai chính phủ Anh! Xưng danh đi, lũ cướp Trọng Tổ Chi Thủ!\n"
        "Các ngươi cấm âm nhạc à? Các ngươi cướp bóc thương nhân à?\n"
        "Môi ta dù khép kín và ta phiêu bạt khắp chốn, nhưng chẳng gì có thể thay đổi tình yêu tự do bất diệt trong ta!"
    ),
    "Aha ... Are you feeling seasick?": "Aha... Say sóng rồi hả?",
    "Open your eyes, followers!": "Mở to mắt ra đi nào, các tín đồ!",
    "It's 12 at noon and the rocking APPLe is welcoming the most unwelcome visitors ...": "12 giờ trưa rồi, và con tàu APPLe cuồng nhiệt đang chào đón những vị khách không mời mà tới nhất...",
    "I'll hold of you a public hearing!": "Ta sẽ mở một phiên điều trần công khai cho lũ các ngươi!",
    "You stalkers, stalking me the Pirate for days.": "Lũ bám đuôi, rình rập Hải Tặc này suốt bao ngày qua.",
    "Get ready to be shocked away by the rock'n'rolling coasters night and day!": "Chuẩn bị đón nhận cơn địa chấn rock 'n' roll quay cuồng ngày đêm đi nhé!",
    "Now, listen to Radio APPLe, come with me! Let's count down to ecstasy!": "Nào, hãy lắng nghe Đài APPLe, cùng hòa nhịp với ta! Cùng đếm ngược đến cực khoái nào!",
    "Three!": "Ba!",
    "Two!": "Hai!",
    "One!": "Một!",
    "Say your names, you British government stooges!": "Xưng danh đi, lũ tay sai chính phủ Anh!",
    "Say your names, you Manus Vindictae robbers!": "Xưng danh đi, lũ cướp Trọng Tổ Chi Thủ!",
    "You banned music?": "Các ngươi cấm âm nhạc à?",
    "You robbed traders?": "Các ngươi cướp bóc thương nhân à?",
    "Our lips are sealed and we wandered": "Môi ta dù khép kín và ta phiêu bạt khắp chốn",
    "but nothing's gonna change": "nhưng chẳng gì có thể thay đổi",
    "our love for freedom ever!": "tình yêu tự do bất diệt trong ta!",
    "What's going on?! What happened?": "Chuyện gì thế này?! Đã xảy ra chuyện gì vậy?!",
    "Captain! There is a huge black ship behind us. We are under attack!": "Thuyền trưởng! Có một con tàu đen khổng lồ ngay phía sau chúng ta. Chúng ta đang bị tấn công!",
    "Bloody hell! Turn off the microphone!": "Chết tiệt! Tắt micro mau lên!",
    "A bridge ...? Veined cannons ...? What the hell is that?!": "Một cây cầu...? Pháo gân guốc...? Cái quái gì thế kia?!",
    "You've gotta be kidding! I only played a song!": "Đùa nhau chắc! Ta chỉ bật có một bản nhạc thôi mà!",
    "Captain, that is the emblem of Manus Vindictae!": "Thuyền trưởng, đó là huy hiệu của Trọng Tổ Chi Thủ!",
    "The wind is wuthering.": "Cơn gió gào thét dữ dội.",
    "Manus Vindictae? Those terrorists?": "Trọng Tổ Chi Thủ? Lũ khủng bố đó sao?",
    'Is it because of my "little thing?" Or ...': 'Là vì "món đồ nhỏ" của ta? Hay là...',
    "Ha. I get it ...": "Ha. Ta hiểu rồi...",
    "Your accomplices are here!": "Đồng bọn của các ngươi kéo tới rồi kìa!",
    "Remember, you're still captives of the Pirate Regulus! Order them to hold fire, or I'll ...": "Nhớ cho kỹ, các ngươi vẫn là tù binh của Hải Tặc Regulus! Ra lệnh cho bọn chúng ngừng bắn mau, không thì ta sẽ...",
    "Another bomb hits the ship. The smell of gunpowder and sparks soon fill the air.": "Một quả pháo nữa giáng trúng con tàu. Mùi thuốc súng và tia lửa nhanh chóng ngập tràn không trung.",
    "*coughs*": "*ho sặc sụa*",
    "We are sinking. Please prepare to abandon the ship, my captain.": "Chúng ta đang chìm dần. Xin hãy chuẩn bị rời tàu, thuyền trưởng của tôi.",
    "Whoa ...": "Ối...",
    "She scrambles to dispel the mute incantation on the captives.": "Cô vội vã giải trừ bùa chú câm lặng trên người các tù binh.",
    "Hey! Hey, hey! I'll let you go. Just please don't sink my ship!": "Này! Này, này! Ta thả các ngươi ra đấy. Làm ơn đừng đánh chìm tàu của ta!",
    "My records are my most precious treasures ... Please, no violence!": "Đĩa than của ta là báu vật quý giá nhất đời... Xin đừng dùng bạo lực!",
    "Hey! Can you hear me? Say something!": "Này! Nghe thấy ta nói không? Nói gì đi chứ!",
    "...": "...",
    "*cough* ... We're not with them. We tried to tell you!": "*khụ*... Chúng tôi không cùng phe với bọn chúng. Đã cố giải thích với cô mãi rồi!",
    "We're investigators from the Foundation.": "Chúng tôi là điều tra viên của Tổ Chức Quỹ.",
    "You've got the wrong people.": "Cô bắt nhầm người rồi.",
    "Ahh ...": "Á...",
    "Protect the records!!": "Bảo vệ đống đĩa than!!",
    # 30102 · King's Trail
    "Regulus's ship's been sunk.": "Tàu của Regulus bị đánh chìm rồi.",
    "Landed ... Good. They landed safely.": "Đáp xuống... Tốt quá. Họ đã tiếp đất an toàn.",
    "Gosh! Those rioters are still after them! At this rate ...": "Trời ơi! Đám bạo loạn kia vẫn còn đuổi theo họ! Cứ đà này thì...",
    "My apologies, Timekeeper.": "Thành thật xin lỗi, Người Giữ Thời Gian.",
    "Are you feeling better?": "Cô đã thấy đỡ hơn chưa?",
    "Battersea Park. Chelsea is across the river.": "Công viên Battersea. Bên kia sông chính là Chelsea.",
    "I sent the backup request without authorization, and you were teleported here ...": "Tôi đã tự ý gửi yêu cầu chi viện mà chưa được cấp phép, khiến cô bị dịch chuyển thẳng tới đây...",
    "It was rushed. The ritual wasn't ready, and you fell into a coma.": "Mọi chuyện quá gấp gáp. Nghi thức chưa hoàn tất nên cô đã rơi vào hôn mê.",
    "... Of course! Timekeeper, I must offer you my deepest apologies.": "...Tất nhiên rồi! Thưa Người Giữ Thời Gian, tôi xin gửi lời tạ lỗi sâu sắc nhất tới cô.",
    "I shouldn't have sent the backup request so hastily. The ritual wasn't ready.": "Tôi không nên hấp tấp gửi yêu cầu chi viện như vậy. Nghi thức còn chưa sẵn sàng.",
    "But thank goodness you're awake now. There's no time to spare.": "Nhưng may quá, giờ cô đã tỉnh rồi. Không còn thời gian để chần chừ nữa.",
    "Please allow me to report and request backup.": "Xin cho phép tôi báo cáo tình hình và đề nghị chi viện.",
    "Go ahead.": "Nói đi.",
    "Two days ago, we met heavy resistance on our mission to register Regulus. She's even captured two of our investigators.": "Hai ngày trước, chúng tôi gặp phải sự kháng cự dữ dội trong nhiệm vụ đăng ký hồ sơ cho Regulus. Cô ta thậm chí còn bắt giữ hai điều tra viên của chúng ta.",
    "Unfortunately, she's now being pursued by Manus Vindictae.": "Không may thay, giờ cô ta lại đang bị Trọng Tổ Chi Thủ truy sát.",
    'Timekeeper, I formally request your aid. We must rescue the investigators, complete the registration of Regulus, and return to the research center before the arrival of the "Storm."': 'Thưa Người Giữ Thời Gian, tôi chính thức thỉnh cầu cô trợ giúp. Chúng ta phải giải cứu hai điều tra viên, hoàn tất đăng ký cho Regulus và trở về trung tâm nghiên cứu trước khi "Cơn Bão" ập đến.',
    "You know I'm not like you, Sonetto. You've trained your whole life to battle with arcanum. I ... took a different path ...": "Cô biết tôi không giống cô mà, Sonetto. Cô đã khổ luyện cả đời để chiến đấu bằng bí thuật. Còn tôi... lại đi một con đường khác...",
    "I know. You don't have to fight, Miss Vertin.": "Tôi hiểu. Cô không cần phải trực tiếp chiến đấu đâu, cô Vertin.",
    "I just need you by my side. To guide me.": "Tôi chỉ cần cô ở bên cạnh. Chỉ dẫn cho tôi.",
    "I've never known a person more perceptive in the arts of arcanum than you. And ...": "Tôi chưa từng gặp ai nhạy bén trong nghệ thuật bí thuật hơn cô. Với lại...",
    'According to the Field Mission Evacuation Instructions, we can request your aid within 24 hours of the "Storm."': 'Theo Chỉ Thị Sơ Tán Nhiệm Vụ Thực Địa, chúng tôi được quyền yêu cầu cô hỗ trợ trong vòng 24 giờ trước khi "Cơn Bão" đổ bộ.',
    "Right, Timekeeper?": "Đúng không, Người Giữ Thời Gian?",
    "You are a careful reader.": "Cô đọc tài liệu kỹ thật đấy.",
    "I'll help you out. Don't worry.": "Tôi sẽ giúp cô. Đừng lo.",
    "Fifty minutes left. Come on, let's move.": "Còn năm mươi phút nữa. Đi thôi.",
    "Please, use this. It'll send us directly to our destination.": "Xin hãy dùng thứ này. Nó sẽ đưa chúng ta đến thẳng nơi cần tới.",
    "And this is ...?": "Đây là...?",
    'A portable floppy disk containing the arcane skill "Teleport." I used one just now to bring you here.': 'Đĩa mềm di động chứa bí thuật "Dịch Chuyển". Lúc nãy tôi vừa dùng một chiếc để đưa cô tới đây.',
    "Ahem ... They're still under experimentation, so they're not entirely stable. Madam Z only gave me three.": "Khụ... Chúng vẫn đang trong giai đoạn thử nghiệm nên chưa hoàn toàn ổn định. Bà Z chỉ cấp cho tôi ba chiếc thôi.",
    "But if everything goes well, they'll save us a lot of time.": "Nhưng nếu trót lọt, chúng sẽ tiết kiệm cho ta rất nhiều thời gian.",
    'Envision the destination, speak its name, and the "Teleport" ritual will begin.': 'Hình dung điểm đến, gọi tên nơi đó, nghi thức "Dịch Chuyển" sẽ khởi động.',
    "Yes, that's right. Everyone is waiting to serve you.": "Đúng vậy. Tất cả đều đang chờ được phục vụ ngài.",
    "Ms. Vertin ...": "Cô Vertin...",
    "You are just like her ... the child whose real name is hidden.": "Cô thật giống người ấy... đứa trẻ giấu kín tên thật của mình.",
    "Yes, that's right. I've seen you before. This name is permitted.": "Đúng vậy. Ta từng gặp cô trước đây rồi. Tên này được chấp thuận.",
    "Wait, something is different ... Your name is, Vertin?": "Khoan đã, có gì đó khang khác... Tên cô là, Vertin sao?",
    "Or ...": "Hay là...",
    "There are too many of them! I can't hold on much longer! What's your status?": "Chúng đông quá! Tôi không cầm cự nổi nữa! Tình hình bên anh sao rồi?",
    "The way back is blocked! I-I'm still trying to break through!": "Đường rút bị chặn rồi! T-Tôi vẫn đang cố phá vây!",
    'Can we get back ... before the "Storm" ...?': 'Liệu ta có quay về kịp... trước "Cơn Bão" không...?',
    "*roars*": "*gầm rú*",
    "Oh, sugar! Sugar!": "Ôi trời đất ơi! Trời đất ơi!",
    "All the money I saved ... My beloved APPLe ... And ...": "Bao nhiêu tiền dành dụm của tôi... Ngài APPLe thân yêu của tôi... Rồi cả...",
    "The tape drive I bought just yesterday ... All sunk to the bottom of the ocean!": "Ổ băng từ tôi mới mua hôm qua... Tất cả chìm nghỉm dưới đáy biển rồi!",
    "Don't be so smug! If I hadn't been protecting the records, I would've beaten the lot of you to a pulp!": "Đừng có vội đắc ý! Nếu không phải bận che chắn đống đĩa than thì ta đã nện cả lũ các ngươi nhừ tử rồi!",
    "Give ... stone ...": "Đưa... đá...",
    "Ah!! What are you doing you bastard!": "Á!! Tên khốn kia, ngươi làm cái quái gì thế!",
    'My records! Pete Townshend! The John "Thunderfingers" live show!!!': 'Đĩa của ta! Pete Townshend! Buổi diễn live của John "Ngón Tay Sấm Sét" đấy!!!',
    "**I'm gonna kill you!!**": "**Ta sẽ giết ngươi!!**",
    "Captain, behind you!": "Thuyền trưởng, coi chừng phía sau!",
    "Found them.": "Tìm thấy họ rồi.",
    "Enemy ahead. Now!": "Kẻ địch phía trước. Ngay bây giờ!",
    "Ascoltare. Capire. Pregare. Perdonare.": "Ascoltare. Capire. Pregare. Perdonare.",
    "Ed è subito sera！": "Ed è subito sera!",
    "As the light shines, the enemies disappear in the blink of an eye.": "Khi luồng sáng bùng lên, kẻ địch biến mất chỉ trong chớp mắt.",
    "Huh? Who's there?": "Hả? Ai đó?",
    "That incantation ... could it be ...?": "Câu chú đó... chẳng lẽ là...?",
    "It's the Chief Investigator! Yes! The Chief's here!": "Là Tổng Điều Tra Viên! Đúng rồi! Tổng Điều Tra tới rồi!",
    'The light of "Teleport" fades away. Two figures show up on the shore.': 'Ánh sáng của "Dịch Chuyển" tan dần. Hai bóng người hiện ra bên bờ sông.',
    "Chief! You arrived just in time! How did you know!?": "Tổng Điều Tra! Cô tới đúng lúc quá! Sao cô biết được vậy!?",
    "I didn't. It's all thanks to the Timekeeper ...": "Không phải tôi. Tất cả là nhờ Người Giữ Thời Gian...",
    "Predicting the enemy's movement mid-teleportation ... you're even more perceptive than I thought!": "Đoán trước hướng di chuyển của kẻ địch ngay giữa lúc dịch chuyển... cô còn nhạy bén hơn tôi tưởng nữa!",
    "You're ... the Timekeeper?": "Cô là... Người Giữ Thời Gian?",
    'Hm. So the "Storm" is coming soon.': 'Hừm. Vậy là "Cơn Bão" sắp tới rồi sao.',
    "Indeed. We have 45 minutes.": "Đúng vậy. Chúng ta còn 45 phút.",
    'I\'ll do my best to help before the "Storm" arrives.': 'Tôi sẽ giúp hết sức trước khi "Cơn Bão" ập tới.',
    "Now everyone, get ready to break through!": "Mọi người, chuẩn bị phá vây thôi!",
    "Regulus, you're doing this too.": "Regulus, cô cũng đi cùng luôn.",
    "Huh?": "Hả?",
    "*sighs* ... Fine. But only because you saved me. Then we're even!": "*thở dài*... Được thôi. Chỉ vì các người đã cứu ta đấy nhé. Coi như hòa!",
    "She carefully hides her records behind a stone, joining the team unwillingly.": "Cô cẩn thận giấu mấy chiếc đĩa than sau tảng đá, miễn cưỡng nhập hội.",
    "Sonetto, your assistance please.": "Sonetto, nhờ cô yểm trợ.",
    "The breach is behind us. The alley towards King's Road!": "Lối thoát ở ngay sau lưng ta. Con hẻm dẫn ra đường King's Road!",
    "The enemies are attacking. We're counting on you, Timekeeper.": "Kẻ địch đang lao tới tấn công. Trông cậy cả vào cô, Người Giữ Thời Gian.",
    "Timekeeper, allow me to go through the basic principles and deployment method of arcanum battle again!": "Người Giữ Thời Gian, xin cho phép tôi nhắc lại nguyên lý cơ bản và cách triển khai trận chiến bí thuật!",
    "It shows the incantations that have been generated here.": "Ở đây hiển thị các chú ngữ vừa được tạo thành.",
    "Tap to select an incantation and summon its ritual.": "Chạm để chọn một chú ngữ và triệu hồi nghi thức của nó.",
    "Tap and hold an incantation to check details of this arcane skill.": "Nhấn giữ một chú ngữ để xem chi tiết bí thuật đó.",
    "Tap again to select an incantation.": "Chạm lại lần nữa để chọn chú ngữ.",
    "It shows our AP here. Choosing an incantation consumes 1 AP. When you're done choosing, the rituals shall begin.": "Đây là điểm hành động (AP) của chúng ta. Chọn một chú ngữ tiêu tốn 1 AP. Sau khi chọn xong, nghi thức sẽ bắt đầu.",
    "Timekeeper, this is our chance.": "Người Giữ Thời Gian, đây là cơ hội của chúng ta.",
    "We're prepared for the change.": "Chúng ta đã sẵn sàng xoay chuyển cục diện.",
    "Look, it shows the star levels of the incantations here.": "Nhìn kìa, cấp sao của từng chú ngữ được hiển thị ở đây.",
    "When two identical incantations of the same star level meet each other, they will be merged into one of a higher star level.": "Khi hai chú ngữ giống hệt nhau và cùng cấp sao nằm cạnh nhau, chúng sẽ hợp nhất thành chú ngữ cấp sao cao hơn.",
    "Tap on a proper incantation to link the neighboring ones and improve its power.": "Chạm vào chú ngữ phù hợp để liên kết những thẻ lân cận và gia tăng uy lực.",
    "We can now summon the ritual, Timekeeper.": "Giờ chúng ta có thể triệu hồi nghi thức rồi, Người Giữ Thời Gian.",
    "We did it ...! We broke out of the enemy's encirclement …": "Làm được rồi...! Chúng ta đã phá vỡ vòng vây của kẻ địch...",
    "Thank you for your decisiveness, Timekeeper.": "Cảm ơn sự quyết đoán của cô, Người Giữ Thời Gian.",
    # 30103 · Teleport
    "We've got some distance from them for now ...": "Tạm thời chúng ta đã cắt đuôi được bọn chúng một đoạn...",
    'Chief, are there any "Teleport" floppy disks left? We need to go now!': 'Tổng Điều Tra, còn chiếc đĩa mềm "Dịch Chuyển" nào không? Ta phải đi ngay thôi!',
    "This is the last one. Let's take Regulus back.": "Đây là chiếc cuối cùng rồi. Đưa Regulus về thôi.",
    "Umm? Where are we going?": "Ừm? Ta đi đâu thế?",
    "Somewhere safe. We won't hurt you.": "Một nơi an toàn. Chúng tôi sẽ không làm hại cô đâu.",
    "We are investigators from the St. Pavlov Foundation. As far as we are aware, you have not registered for the arcanum license.": "Chúng tôi là điều tra viên thuộc Quỹ St. Pavlov. Theo hồ sơ hiện có, cô vẫn chưa đăng ký giấy phép sử dụng bí thuật.",
    "Unauthorized use of arcanum is a violation of the Public Security Law. You are required to cooperate with our investigation and registration process.": "Sử dụng bí thuật trái phép là hành vi vi phạm Đạo luật An ninh Công cộng. Cô bắt buộc phải hợp tác với quy trình điều tra và đăng ký của chúng tôi.",
    "Just come back with us to the research center and—": "Chỉ cần theo chúng tôi về trung tâm nghiên cứu rồi—",
    "Sonetto looks at the sky, where thunder is bursting constantly.": "Sonetto ngước nhìn bầu trời nơi sấm sét đang liên hồi rền vang.",
    "We need to move quickly.": "Chúng ta phải hành động nhanh lên.",
    "Huh? Are you ... recruiting me?": "Hả? Các người... đang chiêu mộ ta đấy à?",
    "Fine! Fine! I'll go with you. But, could you show me the floppy disk first?": "Được rồi! Được rồi! Ta đi cùng các người. Nhưng trước hết cho ta ngó qua cái đĩa mềm kia chút được không?",
    "Sure. Go ahead.": "Tất nhiên. Mời cô.",
    "Wow ... so incantations can really be recorded and read!": "Chà... hóa ra chú ngữ thật sự có thể ghi lại và đọc ra được sao!",
    "A floppy disk that stores advanced arcane skills. Awesome! If only I could take a look inside ...": "Một chiếc đĩa mềm lưu trữ bí thuật cao cấp. Đỉnh thật đấy! Giá mà ta được mổ xẻ xem bên trong có gì...",
    "Hmm ... so this is where you start the ritual ... looks like a signature will work ...": "Hừm... hóa ra khởi động nghi thức ở chỗ này... xem ra chỉ cần một chữ ký là chạy...",
    "That's right. I heard you were a fan of technolo- ...": "Đúng vậy. Nghe nói cô rất mê công ngh—...",
    "Everyone—get down!": "Mọi người—cúi xuống!",
    "Ambush!": "Có phục kích!",
    "*cough* ... Is anyone hurt?": "*khụ*... Có ai bị thương không?",
    "*roars* Give me ...!": "*gầm gừ* Đưa cho ta...!",
    "Careful! There's another gang of rioters! They're blocking the way ahead!": "Cẩn thận! Lại một đám bạo loạn nữa! Chúng chặn mất lối phía trước rồi!",
    "Manus Vindictae has been silent for some time ... Why are there so many of them now?": "Trọng Tổ Chi Thủ đã im hơi lặng tiếng suốt một thời gian dài... Sao tự dưng lại kéo ra đông thế này?",
    "We need to take them down first. Sonetto, your assistance, please!": "Phải hạ bọn chúng trước đã. Sonetto, nhờ cô hỗ trợ!",
    "These enemies look stranger than before, and even more dangerous.": "Đám kẻ địch này trông kỳ quái hơn ban nãy, và cũng nguy hiểm hơn nhiều.",
    "Timekeeper, we need to go one step further. Observe, meditate, and create stronger incantations.": "Người Giữ Thời Gian, ta cần tiến thêm một bước nữa. Quan sát, tĩnh tâm và tạo ra những chú ngữ mạnh mẽ hơn.",
    "Move the incantation to merge 2 into 1. Incantations can be leveled up to 3-star at most.": "Di chuyển chú ngữ để hợp nhất 2 thành 1. Chú ngữ có thể nâng tối đa lên cấp 3 sao.",
    "I'll leave the rest to you, Timekeeper.": "Phần còn lại xin nhờ cả vào cô, Người Giữ Thời Gian.",
    "Well done! I knew it ... You are gifted as a commander!": "Tuyệt lắm! Quả nhiên không sai... Cô đúng là có thiên phú chỉ huy!",
    "Our AP is invaluable. Moving incantations will cost AP as well.": "Điểm hành động của ta vô cùng quý giá. Di chuyển vị trí chú ngữ cũng sẽ tiêu tốn AP.",
    "You must play the cards right based on the situation. You've been pretty good at that.": "Phải tính toán từng nước đi tùy theo tình thế. Cô đang làm rất tốt điều đó rồi.",
    "We're now fully prepared to face the enemy.": "Giờ chúng ta đã hoàn toàn sẵn sàng nghênh chiến.",
    "That was close. We finally got rid of them.": "Suýt nữa thì nguy. Cuối cùng cũng giải quyết xong đám đó.",
    "Let's get a move on. Time is of the essence.": "Khởi hành nhanh thôi. Thời gian không chờ đợi ai đâu.",
    "Please hand me the floppy disk, Regulus. I'll start the ritual ...": "Phiền đưa tôi chiếc đĩa mềm nhé, Regulus. Tôi sẽ khởi động nghi thức...",
    "Hm? Regulus ... Where is she?": "Hửm? Regulus... Cô ấy đâu rồi?",
    "It appears she triggered the ritual and disappeared in the chaos.": "Hình như cô ta đã tự kích hoạt nghi thức rồi chuồn mất giữa lúc hỗn loạn rồi.",
    "A beam of dim light flashes behind the rock in the distance.": "Một tia sáng mờ lóe lên phía sau tảng đá đằng xa.",
    "She must've been in a rush, leaving all that behind.": "Chắc cô ấy vội quá nên bỏ quên cả đống đồ lại đây rồi.",
    "We'll have to make our way back on foot ... Chief, we need to give up the Regulus mission.": "Ta đành phải đi bộ quay về thôi... Tổng Điều Tra, chúng ta buộc phải từ bỏ nhiệm vụ với Regulus.",
    'The longer we stay here, the more likely we are to be caught in the "Storm." As I\'m sure you know, Chief, if that happens ...': 'Ở lại đây càng lâu, ta càng dễ bị cuốn vào "Cơn Bão". Chắc Tổng Điều Tra cũng rõ, nếu chuyện đó xảy ra thì...',
    "... you'll be disqualified as an investigator.": "...cô sẽ bị tước tư cách điều tra viên đấy.",
    "Let's split up.": "Chia nhau ra thôi.",
    "You return to the Foundation and make the report. As Chief Investigator, I will stay until the last moment.": "Hai người quay về Tổ Chức Quỹ báo cáo đi. Với tư cách Tổng Điều Tra Viên, tôi sẽ ở lại đến giây phút cuối cùng.",
    'What are you going to do after Regulus\'s registration? The "Storm" is about to come.': 'Sau khi đăng ký xong cho Regulus cô định làm gì? "Cơn Bão" sắp ập đến rồi đấy.',
    '"Express gratitude, salute, and see them off. Never disturb the lives of the registrants."': '"Bày tỏ lòng biết ơn, chào nghi lễ và tiễn đưa họ. Tuyệt đối không xáo trộn cuộc sống của người đăng ký."',
    'You haven\'t seen the "Storm" yet, have you?': 'Cô vẫn chưa từng tận mắt thấy "Cơn Bão", đúng không?',
    'I-I am not qualified. Thus far, you are the only one who can move freely during the "Storm."': 'T-Tôi chưa đủ tư cách. Cho đến nay, cô vẫn là người duy nhất có thể tự do hành động giữa "Cơn Bão".',
    "Have you found out where Regulus usually spends her time? Or anyone who knows her?": "Các người đã điều tra xem Regulus thường hay lui tới đâu chưa? Hoặc có ai quen biết cô ấy không?",
    "Yes. She often turns up in the West End, hanging around Carnaby Street and King's Road.": "Rồi ạ. Cô ta hay xuất hiện ở khu West End, loanh quanh phố Carnaby và đường King's Road.",
    "She used to buy records at the store on Kingly Court. She may've returned there.": "Cô ta từng mua đĩa than tại cửa hàng trong ngõ Kingly Court. Có thể cô ta đã quay lại đó.",
    "Oh, and be careful! She can control light with her arcane skills.": "À, nhớ cẩn thận đấy! Bí thuật của cô ta có thể điều khiển ánh sáng.",
    "I see. Let's go, Sonetto.": "Tôi hiểu rồi. Đi thôi, Sonetto.",
    "Are you coming with me? I thought you would leave after we defeated those Manus Vindictae ... Ahh, thank you!": "Cô đi cùng tôi thật sao? Tôi cứ tưởng sau khi đánh lui Trọng Tổ Chi Thủ thì cô sẽ rời đi chứ... À, cảm ơn cô nhiều lắm!",
    "It's nothing. I have my own mission ...": "Không có gì. Tôi cũng có nhiệm vụ của riêng mình...",
    "... also in Kingly Court.": "...cũng ở ngay Kingly Court.",
    # 30104 · Invisible Pirate
    "When did it start to rain?": "Trời bắt đầu mưa từ lúc nào thế nhỉ?",
    "The cityscape is reflected in the puddle, swaying cheerfully with the ripples. The fashionable city, the optimistic people—looks as if the prosperity would last through all eras and never die.": "Cảnh sắc đô thành phản chiếu dưới vũng nước, khẽ rung rinh vui tươi theo từng gợn sóng. Thành phố sành điệu, con người lạc quan — tưởng chừng sự phồn hoa này sẽ trường tồn qua muôn kiếp chẳng bao giờ tàn phai.",
    "EXTRA! EXTRA! READ ALL ABOUT IT!": "TIN ĐẶC BIỆT! TIN ĐẶC BIỆT! ĐỌC NGAY KẺO LỠ!",
    "The story of The Hero Pickles will be brought to the big screen! Rule, Britannia!": "Câu chuyện về Anh Hùng Pickles sắp được đưa lên màn ảnh rộng! Britannia muôn năm!",
    "The Hero Pickles ... This is ...": "Anh Hùng Pickles... Đây là...",
    "Hey, coming through! Tommy, is Regulus not here again today? If she doesn't show up, I'm taking that motorbike of hers.": "Này, tránh đường coi! Tommy, hôm nay Regulus lại không có ở đây à? Nếu con nhỏ không ló mặt ra là tao cuỗm luôn chiếc mô-tô của nó đấy.",
    "Hey, don't be such a louse! Didn't you listen to the radio this morning? Her ship's been sunk!": "Này, đừng có quá đáng thế chứ! Sáng nay chị không nghe đài à? Tàu của chị ấy bị đánh chìm rồi!",
    "Are you talking about Regulus of the APPLe?": "Cậu đang nhắc tới Regulus của tàu APPLe sao?",
    "Who's asking?": "Ai hỏi đấy?",
    "I'm her friend. She left something.": "Tôi là bạn cô ấy. Cô ấy bỏ quên chút đồ.",
    "Huh! These are ...!": "Hả! Mấy thứ này là...!",
    "Looking at the records, the newsboy lets down his guard.": "Nhìn thấy mấy chiếc đĩa than, cậu bé bán báo liền hạ cảnh giác.",
    "There's a good chance she's in the cafe over there. Just don't draw the attention of the coppers, eh?": "Khả năng cao là chị ấy đang ở quán cà phê đằng kia kìa. Đừng làm mấy ông cớm chú ý đấy nhé?",
    "Thank you very much for your assistance.": "Cảm ơn cậu rất nhiều vì đã giúp đỡ.",
    "You're very serious. If you really wanna thank me, just buy a copy of The Times.": "Chị nghiêm túc quá đấy. Nếu muốn cảm ơn thật thì mua giúp em một tờ The Times đi.",
    "See, it's all good news on the first two pages. That only comes along once in a thousand years!": "Xem này, cả hai trang đầu toàn tin tốt lành thôi. Ngàn năm mới có một dịp đấy!",
    "I-I'll take a copy, please.": "T-Tôi mua một tờ nhé.",
    "Sonetto puts away the newspaper carefully and runs towards the cafe while forcing herself to calm down.": "Sonetto cẩn thận cất tờ báo vào túi rồi chạy về phía quán cà phê, vừa chạy vừa tự trấn tĩnh bản thân.",
    "Do you like the world outside, Sonetto?": "Cô thích thế giới bên ngoài lắm à, Sonetto?",
    "...!": "...!",
    "No ... I am just ...": "Không... Tôi chỉ là...",
    "I'm just curious. I'll throw it away when I've finished. Please don't think too much of it.": "Tôi chỉ tò mò chút thôi. Đọc xong tôi sẽ vứt đi ngay. Xin đừng bận tâm.",
    "*chewing sound*": "*tiếng nhai rộp rộp*",
    "Hmm? That voice ...": "Hửm? Tiếng đó là...",
    "Timekeeper, look at that table!": "Người Giữ Thời Gian, nhìn cái bàn kia kìa!",
    "A piece of bread is floating in the air above a table of the cafe's, disappearing little by little.": "Một mẩu bánh mì đang lơ lửng giữa không trung phía trên bàn quán cà phê, rồi cứ thế vơi dần từng chút một.",
    "Mmm Mhm! Yummy! Mmm, so good!": "Ưm ưm! Ngon tuyệt! Chà, béo ngậy thật!",
    "One more Earl Grey with brown sugar, please! ♪": "Cho thêm một tách trà Bá Tước đường nâu nữa nhé! ♪",
    "Oh, now I understand! She's using an optical arcane skill to make herself invisible.": "À, tôi hiểu rồi! Cô ta đang dùng bí thuật quang học để tự tàng hình.",
    'Sonetto takes out her pen quickly and points it at the cup held by "the invisible one."': 'Sonetto nhanh chóng rút bút ra, chĩa thẳng về phía chiếc tách đang nằm trên tay "kẻ vô hình".',
    "Am himmel wechselt man die bühnenbilder!": "Am himmel wechselt man die bühnenbilder!",
    "Whoa ...! Wh-what?!": "Ối...! C-Cái gì thế?!",
    "Ah! My tea!": "Á! Trà của tôi!",
    "Regulus, will you cooperate or not? I need your answer.": "Regulus, cô có chịu hợp tác hay không? Tôi cần câu trả lời.",
    "The Foundation is an authority working with the government!": "Tổ Chức Quỹ là cơ quan câu kết với chính phủ!",
    "If I register with you, my location will be exposed. You'll know where I am, no matter where I go.": "Nếu đăng ký với các người, hành tung của ta sẽ bị lộ sạch. Đi đâu các người cũng lần ra được hết.",
    "I am not doing it!": "Ta tuyệt đối không làm đâu!",
    "Sonetto sighs and looks at the sky.": "Sonetto khẽ thở dài rồi ngước nhìn bầu trời.",
    "It seems to be her habit before a battle.": "Có vẻ đó là thói quen của cô ấy trước mỗi trận chiến.",
    "... May the peace be with us.": "...Cầu cho bình yên ở lại với chúng ta.",
    "Hmph! So you sabotaged my arcane skills, who cares? I'll just go invisible again!": "Hừ! Phá bùa chú của ta thì đã sao? Ta lại tàng hình tiếp cho xem!",
    "No weakness will give me away this time! Catch me if you can!": "Lần này sẽ chẳng còn sơ hở nào đâu! Bắt được thì cứ việc!",
    "Well ... time to change my strategy.": "Chà... tới lúc đổi chiến thuật rồi.",
    "Please guide me.": "Xin hãy chỉ dẫn cho tôi.",
    "Ouch! It hurts! Hahaha ... If that's what you got, this pirate will not be caught!": "Á! Đau đấy! Hahaha... Chỉ có ngần ấy bản lĩnh thì đừng hòng bắt được hải tặc này!",
    "You better listen up! Now's the time to rock your world!": "Vểnh tai lên mà nghe cho kỹ! Tới lúc làm rung chuyển thế giới của các người rồi đây!",
    "Don't worry, Timekeeper. I now have enough Moxie.": "Đừng lo, Người Giữ Thời Gian. Tôi đã tích đủ Linh Hứng rồi.",
    "I can see further and hear better. I can now summon a stronger ritual capable of unveiling the useless facades.": "Tôi nhìn xa hơn và nghe rõ hơn rồi. Giờ tôi có thể triệu hồi nghi thức mạnh mẽ hơn để xé toạc mọi lớp ngụy trang vô ích.",
    "Turn your eyes on me and listen to my incantation. Witness my Ultimate!": "Hướng mắt về phía tôi và lắng nghe câu chú này. Hãy chứng kiến Tuyệt Kỹ của tôi!",
    "This ... seems pretty dangerous.": "Chiêu này... trông có vẻ nguy hiểm thật đấy.",
    "Do not worry, Timekeeper. I will keep things in check.": "Đừng lo lắng, Người Giữ Thời Gian. Tôi sẽ kiểm soát mọi thứ.",
    # 30105 · The Storm Overture
    "Ouch! It hurts ... really hurts ...": "Á! Đau quá... đau chết mất...",
    "Regulus jumps back and falls heavily to the ground. She seems to be hurt badly.": "Regulus nhảy lùi lại rồi ngã nhào xuống đất. Xem ra cô ấy bị thương không nhẹ.",
    "Huh?!": "Hả?!",
    "I'm not finished yet. Stand up and continue the fight!": "Tôi vẫn chưa xong đâu. Đứng dậy đấu tiếp đi!",
    "Arm's broken! Oh! Bugger!": "Gãy tay rồi! Ôi! Xui xẻo thật!",
    "Her face has gone pale ... Let me check her out.": "Mặt cô ấy tái mét rồi kìa... Để tôi kiểm tra xem sao.",
    "Vertin squats next to Regulus and blocks Sonetto's eyesight.": "Vertin ngồi xổm xuống cạnh Regulus, khéo léo che khuất tầm mắt của Sonetto.",
    "Wh-what are you doing?": "C-Cô đang làm gì thế?",
    "It's a Misty Bubble Ball. You know how to use it, right?": "Đây là Quả Cầu Bọt Sương. Cô biết cách dùng nó mà, phải không?",
    "Huh ...?": "Hả...?",
    "I need your help. So until you can give it to me, I'll help you out.": "Tôi cần cô giúp một tay. Thế nên trước khi cô trả lời tôi, tôi sẽ cứu cô thoát khỏi đây.",
    "Meet me at the bookstore on Oxford Street.": "Gặp tôi ở hiệu sách trên phố Oxford.",
    "Now, push me.": "Giờ thì, đẩy tôi ra đi.",
    "Shocked for half a second, Regulus pushes Vertin away with great strength.": "Sững người mất nửa giây, Regulus dồn sức đẩy mạnh Vertin ngã ra sau.",
    '"Bang!"': '"Đoàng!"',
    "Huh! Timekeeper ...!": "Hả! Người Giữ Thời Gian...!",
    "*coughs* ... Protect your eyes ...": "*khụ khụ*... Che mắt lại đi...",
    "I was careless. But ... we should be fine.": "Là tôi bất cẩn. Nhưng... chắc không sao đâu.",
    "The effects of the Misty Bubble Ball only last so long. She can't have gotten far.": "Hiệu lực của Quả Cầu Bọt Sương chỉ kéo dài trong chốc lát thôi. Cô ta chưa thể chạy xa được.",
    "Sonetto ... are you really going to continue the mission?": "Sonetto... cô vẫn định tiếp tục nhiệm vụ sao?",
    'The "Storm" will arrive shortly.': '"Cơn Bão" sắp ập đến nơi rồi.',
    "If you don't go back now, it'll be too late.": "Nếu giờ không quay về, sẽ không kịp nữa đâu.",
    "At least ... let me search these stores again.": "Ít nhất... hãy để tôi lục soát lại mấy cửa hiệu này một lượt nữa.",
    "It's the same determined face. She put it on before every exam.": "Vẫn nét mặt kiên quyết ấy. Cô ấy luôn mang vẻ mặt đó trước mỗi kỳ thi.",
    "Sonetto strides over the rising puddles on the ground and runs into the department store.": "Sonetto sải bước qua những vũng nước đang dâng cao trên mặt đường rồi chạy thẳng vào cửa hàng bách hóa.",
    "Where to go now?": "Giờ đi đâu đây?",
    "The bookstore on Oxford Street? No, of course not.": "Hiệu sách trên phố Oxford ư? Không, dĩ nhiên là không rồi.",
    "But to the place which she never agreed to meet at.": "Mà là đến nơi hai người chưa từng hẹn trước.",
    "Whoa! You scared me! Didn't we say the bookstore ...?": "Ối! Hết cả hồn! Chẳng phải ta hẹn ở hiệu sách sao...?",
    "Exactly. Isn't this the bookstore?": "Chính xác. Đây chẳng phải hiệu sách thì là gì?",
    "Misty Bubble Balls have an easily traceable scent. Sonetto will be here any minute.": "Quả Cầu Bọt Sương có mùi rất dễ lần dấu. Chỉ lát nữa thôi Sonetto sẽ tìm tới đây.",
    "So ... So what do you want from me?! I-I don't want any part of this!": "Thế... Thế cô muốn gì ở ta?! T-Ta không muốn dính líu vào mấy chuyện này đâu!",
    "Relax. I'm not going to take you to the Foundation. I simply ask that you go somewhere safe with me.": "Bình tĩnh nào. Tôi không đưa cô về Tổ Chức Quỹ đâu. Tôi chỉ muốn mời cô cùng đi đến một nơi an toàn.",
    'Regulus, I need you to **brave the "Storm"** with me.': 'Regulus, tôi cần cô cùng tôi **đón lấy "Cơn Bão"**.',
    'Brave the "Storm"?': 'Đón lấy "Cơn Bão"?',
    "Shh! She's here.": "Suỵt! Cô ấy tới rồi.",
    "Fluctuation of arcane skills comes from outside. Vertin takes a mustache from the table and sticks it to Regulus's face immediately.": "Dao động bí thuật vọng vào từ bên ngoài. Vertin vớ ngay bộ ria mép giả trên bàn dán thẳng lên mặt Regulus.",
    "Timekeeper! Any progress ... on your end?": "Người Giữ Thời Gian! Bên cô... có manh mối gì không?",
    "I'm sorry ...": "Tôi xin lỗi...",
    "You're shaking your head ... That means ...": "Cô lắc đầu rồi... Điều đó có nghĩa là...",
    "The mission ... We've ... failed ...?": "Nhiệm vụ... Chúng ta... thất bại rồi sao...?",
    'A thunder brings Regulus back to her senses. She looks at her leather boots. They are already soaked by the "raindrops."': 'Một tiếng sấm vang kéo Regulus bừng tỉnh. Cô cúi nhìn đôi bốt da của mình — chúng đã ướt đẫm những "giọt mưa".',
    "Pink raindrops, yellow raindrops, and blue raindrops are spreading like paints in water.": "Những giọt mưa hồng, vàng, xanh lam loang ra khắp chốn như màu nước hòa tan.",
    "The edges of the buildings begin to melt. So bizarre, like the patterns in comic books.": "Đường viền các tòa nhà bắt đầu tan chảy. Kỳ dị hệt như những mảng hình trong truyện tranh.",
    "Ti-Timekeeper ...": "Ng-Người Giữ Thời Gian...",
    "Her face is pale.": "Gương mặt cô ấy trắng bệch.",
    'When will the "Storm" begin?': 'Bao giờ "Cơn Bão" bắt đầu?',
    "In ten minutes.": "Mười phút nữa.",
    "The collage of Richard Hamilton falls from the sky, splashing rain all over her.": "Những mảng tranh cắt dán kiểu Richard Hamilton rơi từ bầu trời xuống, tạt mưa ướt sũng người cô.",
    "But she just nods in a hasty manner, her eyes seemingly frozen.": "Thế nhưng cô chỉ vội vã gật đầu, ánh mắt dường như đông cứng lại.",
    "I should go. I have to go back.": "Tôi phải đi đây. Tôi buộc phải quay về.",
    "... Thank you very much for your support, Timekeeper.": "...Cảm ơn cô rất nhiều vì đã hỗ trợ, Người Giữ Thời Gian.",
    "Sonetto turns around and runs the way back.": "Sonetto xoay người chạy ngược trở về.",
    "The rain ... is it rising from the ground?": "Mưa... đang rơi ngược từ mặt đất lên trời sao?",
    "No more escaping. Regulus stands at the door, totally frozen with shock.": "Không còn đường trốn nữa. Regulus đứng chôn chân bên ngưỡng cửa, bàng hoàng đến sững sờ.",
    "She reaches out for the raindrops and watches them flying towards the sky through her fingers, feeling confused.": "Cô đưa tay hứng lấy những giọt mưa, ngơ ngác nhìn chúng lướt qua kẽ tay bay ngược lên bầu trời.",
    "Why is everyone acting as if nothing's happening? Are my eyes playing tricks on me?": "Sao ai nấy đều coi như chẳng có chuyện gì xảy ra thế này? Mắt ta hoa lên rồi à?",
    "This is really, really weird.": "Chuyện này quái đản thật sự luôn đấy.",
    "You can see it too, which proves you're the one I'm looking for.": "Cô cũng nhìn thấy chúng — điều đó chứng tỏ cô chính là người tôi đang tìm kiếm.",
    "She draws back in haste until falling down in a puddle behind her.": "Cô luống cuống lùi lại cho đến khi ngã nhào xuống vũng nước phía sau.",
    "Looking for me? No. No way ...": "Tìm ta á? Không. Không đời nào...",
    "Are these hallucinations? Did you use a potion on me?!": "Đây là ảo giác đúng không? Cô bỏ thuốc ta rồi phải không?!",
    'Why? I don\'t even have that "little thing" anymore!': 'Tại sao chứ? Ta đâu còn giữ "món đồ nhỏ" kia nữa đâu!',
    "Enough! Stop running!": "Đủ rồi! Đừng chạy nữa!",
    'The "Storm" is here.': '"Cơn Bão" tới rồi.',
    "At the last moment, Vertin finally manages to open the suitcase and push Regulus inside.": "Vào giây phút cuối cùng, Vertin kịp bật mở chiếc vali và đẩy Regulus vào bên trong.",
    "Look at the world through your own eyes!": "Hãy tự mình nhìn thế giới này bằng chính đôi mắt của cô đi!",
    "What ...What?I'm not like them.I am here to protect you.": "Cái... Cái gì vậy? Tôi không giống bọn họ. Tôi đến đây để bảo vệ cô.",
    "What ...": "Cái...",
    "What?": "Gì vậy?",
    "I'm not like them.": "Tôi không giống bọn họ.",
    "I am here to protect you.": "Tôi đến đây để bảo vệ cô.",
    # 30106 · The Living Past
    "I ... This is ...": "Ta... Đây là...",
    "I ... I don't get it ...": "Ta... Ta chẳng hiểu nổi...",
    "It's alright. It's just ... the end of an era.": "Không sao đâu. Chỉ là... dấu chấm hết của một thời đại thôi.",
    "And you survived.": "Và cô đã sống sót.",
    'You\'ve braved the "Storm." My experiment succeeded. Thank you for your help.': 'Cô đã vượt qua được "Cơn Bão". Thử nghiệm của tôi thành công rồi. Cảm ơn sự giúp đỡ của cô.',
    "What experiment? The end of an era ... What do you mean ...? I-I don't understand what you're talking about!": "Thử nghiệm gì cơ? Dấu chấm hết của một thời đại... Cô nói vậy là có ý gì...? T-Ta chẳng hiểu cô đang nói cái gì cả!",
    "Relax, Regulus. I will tell you, but not here.": "Bình tĩnh đi, Regulus. Tôi sẽ kể cho cô nghe, nhưng không phải ở đây.",
    "Say this with me ...": "Hãy đọc theo tôi...",
    '"Ne iru milde en tiun bonan nokton."': '"Ne iru milde en tiun bonan nokton."',
    "Hold my hand. Let me take you into the suitcase.": "Nắm tay tôi đi. Để tôi đưa cô vào trong chiếc vali.",
    "The ... suitcase?": "Chiếc... vali á?",
    "Close your eyes.": "Nhắm mắt lại đi.",
    "Follow me. All the way down to the end of the path and into the depths.": "Đi theo tôi. Men theo con đường này tới tận cùng chiều sâu.",
    "It's dark. I ... I can't see anything ...": "Tối quá. Ta... Ta chẳng thấy gì cả...",
    "Where, where are you taking me?": "Cô, cô đang dẫn ta đi đâu thế?",
    'A safe place. An "ark" ... sailing in the "Storm."': 'Một chốn an toàn. Một "con tàu Nô-ê"... căng buồm giữa "Cơn Bão".',
    "No one can follow us here. We can speak freely.": "Không ai lần theo ta vào đây được đâu. Ta có thể nói chuyện thoải mái rồi.",
    "Wow ... Giant stone statues, huge electronic machines, a whole wall of photos ...": "Chà... Tượng đá khổng lồ, máy móc điện tử đồ sộ, cả một bức tường kín đặc ảnh chụp...",
    "Please allow me to re-introduce myself.": "Cho phép tôi tự giới thiệu lại từ đầu.",
    "I'm from the St. Pavlov Foundation—the same place as the investigators you just met. We actually grew up there together.": "Tôi xuất thân từ Quỹ St. Pavlov — cùng nơi với mấy điều tra viên cô vừa gặp. Thật ra chúng tôi đã lớn lên cùng nhau ở đó.",
    "I am the Timekeeper. I keep track of time in the outside world.": "Tôi là Người Giữ Thời Gian. Tôi dõi theo dòng chảy thời gian của thế giới bên ngoài.",
    "... That is to say, I am the one who records the beginnings and ends of eras.": "...Nói cách khác, tôi là kẻ ghi chép điểm khởi đầu và hồi kết của từng thời đại.",
    "You're saying that ... these photos here are ...": "Ý cô là... những bức ảnh ở đây đều là...",
    "... Huh? It's Lewis. I know him!": "...Ủa? Lewis kìa. Ta quen anh chàng này!",
    "Yes. I took this photo several days ago. He was selling Hoover upright vacuum cleaners in the West End and thought photos would help business, so he gladly posed for it.": "Phải. Tôi chụp tấm này vài ngày trước. Anh ấy bán máy hút bụi đứng Hoover ở West End, nghĩ rằng chụp ảnh sẽ giúp đắt hàng nên vui vẻ tạo dáng lắm.",
    "Why did you take a photo of him? How's he ...?": "Sao cô lại chụp ảnh anh ta? Giờ anh ấy sao rồi...?",
    "This is Marion Smith, a single mother. She worried if she could afford to feed her child every night, but she never gave up her dream of being a writer.": "Đây là Marion Smith, một bà mẹ đơn thân. Đêm nào cô ấy cũng trăn trở chuyện cơm áo nuôi con, nhưng chưa bao giờ từ bỏ giấc mơ trở thành nhà văn.",
    "I met her at a snack bar at 2 a.m. Her one-act play about the Trans-Antarctic Expedition was a real masterpiece.": "Tôi gặp cô ấy ở một tiệm ăn khuya lúc 2 giờ sáng. Vở kịch một màn của cô ấy viết về Chuyến Thám Hiểm Xuyên Nam Cực thật sự là một kiệt tác.",
    "This is Julie, who once invited me to her house. Her bedroom wall was covered with posters of Rivaldo ...": "Đây là Julie, cô bé từng mời tôi tới nhà chơi. Tường phòng ngủ của em ấy dán kín áp phích của Rivaldo...",
    "... the FIFA World Player of the Year, who then became a mass idol.": "...Cầu thủ xuất sắc nhất năm của FIFA, người sau này trở thành thần tượng của cả một thế hệ.",
    "Trans-Antarctica Expedition, Rivaldo, I've never heard of them.": "Chuyến Thám Hiểm Xuyên Nam Cực, Rivaldo... Ta chưa từng nghe tới những cái tên đó bao giờ.",
    "They're stories from a long, long time to come.": "Đó là những câu chuyện của rất, rất lâu về sau này.",
    "These photos date forward to 1999. My time.": "Những bức ảnh này kéo dài tới tận năm 1999. Thời đại của tôi.",
    "Our time is going backwards, Regulus.": "Thời gian của chúng ta đang trôi ngược, Regulus ạ.",
    "At the countdown to the millennium, before the clock struck twelve, time reversed. We were sent back to the explosion of the supernova in the 80s, to the release of VHS ...": "Vào khoảnh khắc đếm ngược bước sang thiên niên kỷ mới, trước khi kim đồng hồ điểm mười hai giờ, thời gian đã đảo chiều. Chúng ta bị cuốn ngược về vụ nổ siêu tân tinh thập niên 80, về ngày băng VHS ra mắt...",
    ".. and to the 1960s, where I met you.": "...và về thập niên 1960, nơi tôi gặp cô.",
    "Time is going backwards?": "Thời gian đang trôi ngược ư?",
    'So the people in the photos—people like me—where are they now? Have they all been "reversed?"': 'Vậy còn những người trong ảnh — những người như ta — giờ họ ở đâu? Tất cả đều đã bị "đảo ngược" hết rồi sao?',
    'Like in the "Storm" just now?': 'Giống như trong "Cơn Bão" vừa nãy ấy à?',
    "Maybe.": "Có lẽ vậy.",
    "I doubt I'll ever see them again.": "Tôi e rằng mình sẽ chẳng bao giờ gặp lại họ nữa.",
    "Before meeting you, I had done so many experiments.": "Trước khi gặp cô, tôi đã thực hiện biết bao nhiêu thí nghiệm.",
    'At one point, I discovered that my suitcase was able to cut the "Storm" out. It can preserve items from the last era too, like these photos.': 'Có dạo tôi phát hiện chiếc vali của mình có thể ngăn cách "Cơn Bão" ở bên ngoài. Nó còn bảo tồn được những kỷ vật từ thời đại trước, như đống ảnh này đây.',
    "So I tried putting newspapers, mushrooms, even Wapaloosies into the case. They all succeeded. However, when it came to the friends I had made in the last era ...": "Thế là tôi thử đưa báo giấy, nấm, thậm chí cả Wapaloosie vào trong vali. Tất cả đều thành công. Thế nhưng, khi thử với những người bạn tôi kết giao ở thời đại trước...",
    "I failed.": "Tôi đã thất bại.",
    "It doesn't work on ordinary people.": "Nó không có tác dụng với người thường.",
    "Maybe I should just record the time ... Be a silent, emotionless observer ... Act as the Foundation has asked me to.": "Có lẽ tôi chỉ nên ghi chép lại thời gian... Làm một kẻ quan sát lặng lẽ, vô cảm... Đóng đúng vai trò mà Tổ Chức Quỹ yêu cầu.",
    "But why are we ...": "Nhưng tại sao chúng ta lại...",
    'Because we can see the mutation of the world? The unusual happenings before the "Storm" ... have left a deep impression on this APPLe.': 'Phải chăng vì chúng ta nhìn thấy được sự biến dị của thế giới? Những hiện tượng dị thường trước "Cơn Bão"... đã để lại ấn tượng rất sâu sắc với kẻ tên APPLe này.',
    "I think so.": "Tôi cũng nghĩ vậy.",
    'When you were out at sea, broadcasting on the radio, Regulus cried out, "Shout it to the full moon!"': 'Khi cô lênh đênh ngoài khơi phát sóng radio, Regulus đã hét lên: "Hét vang lên hướng về vầng trăng tròn!"',
    "It was the beginning of the month. There couldn't have been a full moon that day. The real moon was to your west ... There were two that night.": "Hôm đó mới là đầu tháng. Không thể nào có trăng tròn vào ngày ấy được. Vầng trăng thật nằm ở phía tây cô... Đêm đó có tới hai mặt trăng.",
    "I realized that you could see what I see in this world. So ...": "Tôi nhận ra cô có thể nhìn thấy những gì tôi thấy trên thế giới này. Vì vậy...",
    "I decided to try it again.": "Tôi quyết định thử thêm một lần nữa.",
    "One last time.": "Một lần cuối cùng.",
    "Ah, umm ...?!": "À, ừm...?!",
    "Whoa, what's going on? Is that ... an earthquake?": "Ối, chuyện gì thế? Có phải... động đất không?",
    "Not good. Seems our suitcase has been found.": "Không hay rồi. Hình như chiếc vali của ta đã bị phát hiện.",
    "By critters maybe, or just someone passing by. Sorry, I need to leave for a while. Need to hide it somewhere safe.": "Chắc là lũ sinh vật kỳ dị, hoặc có ai đó đi ngang qua. Xin lỗi, tôi phải ra ngoài một lát. Phải giấu nó vào chỗ an toàn.",
    "Hey. Wait.": "Này. Khoan đã.",
    "... The things you're doing ... Does your boss know?": "...Mấy chuyện cô đang làm... Sếp của cô có biết không đấy?",
    "This is my own will.": "Đây là ý nguyện của riêng tôi.",
    'I can\'t stand aside and watch you be taken away by Sonetto; have you disappear like the others in the "Storm."': 'Tôi không thể khoanh tay đứng nhìn cô bị Sonetto áp giải đi; rồi biến mất như bao người khác trong "Cơn Bão".',
    "There's also something I need to find out for myself ...": "Và tôi cũng có một điều cần tự mình tìm ra lời giải...",
    "... The truth.": "...Sự thật.",
    "Solid.": "Chí khí đấy.",
    "Mr. APPLe, could you please give Vertin a hand?": "Ngài APPLe, phiền ngài giúp Vertin một tay nhé?",
    "I ... need some time to think about all this ...": "Ta... cần chút thời gian để ngẫm lại mọi chuyện...",
    "About everything you said.": "Về tất cả những gì cô vừa nói.",
}


def build_vi_301(wiki_dir: Path) -> None:
    ch_path = wiki_dir / "chapters" / f"{CHAPTER_ID}.json"
    if not ch_path.exists():
        raise FileNotFoundError(f"Missing base chapter file: {ch_path}")
    ch_data = json.loads(ch_path.read_text(encoding="utf-8"))

    missing_texts: list[str] = []
    missing_choices: list[str] = []
    missing_titles: list[str] = []

    vi_scenes: list[dict[str, Any]] = []
    vi_lines: list[dict[str, Any]] = []

    for sc in ch_data["scenes"]:
        raw_title = sc["title"]
        if " — Choice " in raw_title:
            base_part, suffix = raw_title.split(" — Choice ", 1)
            vi_base = UNIT_TITLES_VI.get(base_part)
            if not vi_base:
                missing_titles.append(base_part)
                vi_base = base_part
            vi_title = f"{vi_base} — Lựa chọn {suffix}"
        else:
            vi_title = UNIT_TITLES_VI.get(raw_title, "")
            if not vi_title:
                missing_titles.append(raw_title)
                vi_title = raw_title

        vi_choices = []
        for c in sc.get("choices", []):
            ctext = CHOICES_VI.get(c["text"])
            if not ctext:
                missing_choices.append(c["text"])
                ctext = c["text"]
            vi_choices.append({
                "index": c["index"],
                "text": ctext,
                "targetSceneId": c["targetSceneId"],
            })

        sc_meta = {k: v for k, v in sc.items() if k != "lines"}
        sc_meta["title"] = vi_title
        sc_meta["choices"] = vi_choices
        vi_scenes.append(sc_meta)

        for ln in sc["lines"]:
            raw_text = ln["text"]
            btype = ln["type"]
            if btype == "section":
                vi_text = SECTIONS_VI.get(raw_text, raw_text)
            else:
                vi_text = LINES_VI.get(raw_text, "")
                if not vi_text:
                    missing_texts.append(f"{ln['lineId']}: {raw_text!r}")
                    vi_text = raw_text

            raw_spk = ln.get("speakerName")
            vi_spk = SPEAKERS_VI.get(raw_spk, raw_spk) if raw_spk else None

            vi_lines.append({
                "lineId": ln["lineId"],
                "sceneId": sc["id"],
                "speakerId": ln["speakerId"],
                "speakerName": vi_spk,
                "type": btype,
                "text": vi_text,
            })

    if missing_titles or missing_choices or missing_texts:
        raise ValueError(
            f"Incomplete VI translation for 301: "
            f"titles={missing_titles[:3]}, choices={missing_choices[:3]}, lines={missing_texts[:5]}"
        )

    vi_dir = wiki_dir / "i18n" / "vi"
    vi_dir.mkdir(parents=True, exist_ok=True)
    vi_payload = {
        "id": CHAPTER_ID,
        "lang": "vi",
        "title": TITLE_VI,
        "synopsis": SYNOPSIS_VI,
        "storyUnitCount": ch_data["storyUnitCount"],
        "trailCount": ch_data["trailCount"],
        "cgs": ch_data.get("cgs", []),
        "scenes": vi_scenes,
        "lines": vi_lines,
    }
    (vi_dir / f"{CHAPTER_ID}.json").write_text(
        json.dumps(vi_payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    # Update _status.json
    status_path = vi_dir / "_status.json"
    status_obj = json.loads(status_path.read_text(encoding="utf-8")) if status_path.exists() else {}
    chapters_list = sorted(set((status_obj.get("chapters") or []) + [CHAPTER_ID]))
    total_chapters = status_obj.get("totalChapters")
    if not total_chapters:
        total_chapters = len(list((wiki_dir / "chapters").glob("*.json")))
    status_obj = {
        "lang": "vi",
        "status": "in_progress",
        "message": "Đã có bản dịch tiếng Việt hoàn chỉnh cho Chương Mở Đầu (301 · Đây Là Ngày Mai).",
        "translatedChapters": len(chapters_list),
        "totalChapters": total_chapters,
        "chapters": chapters_list,
    }
    status_path.write_text(json.dumps(status_obj, ensure_ascii=False, indent=2), encoding="utf-8")

    # Update story_index.json for chapter 301
    index_path = wiki_dir / "story_index.json"
    if index_path.exists():
        idx_data = json.loads(index_path.read_text(encoding="utf-8"))
        for cat in idx_data.get("categories", []):
            for grp in cat.get("groups", []):
                for ch in grp.get("chapters", []):
                    if ch["id"] == CHAPTER_ID:
                        ch["hasVi"] = True
                        ch["titleVi"] = TITLE_VI
                        ch["synopsisVi"] = SYNOPSIS_VI
                        if "vi" not in ch["languages"]:
                            ch["languages"].append("vi")
        index_path.write_text(
            json.dumps(idx_data, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )

    print(f"[vi] Built wiki-data/i18n/vi/{CHAPTER_ID}.json ({len(vi_scenes)} scenes, {len(vi_lines)} lines)")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dir", default="wiki-data", help="Path to wiki-data directory")
    args = ap.parse_args()
    build_vi_301(Path(args.dir))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

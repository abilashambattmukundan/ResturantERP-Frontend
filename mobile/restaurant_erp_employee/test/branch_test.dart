import 'package:flutter_test/flutter_test.dart';
import 'package:restaurant_erp_employee/src/features/branch/branch.dart';

void main() {
  test('parses the HRMS branch picker response', () {
    final branch = EmployeeBranch.fromJson(<String, dynamic>{
      'id': 'branch-123',
      'name': 'Central Kitchen',
      'code': 'CK01',
      'timeZoneId': 'Asia/Kolkata',
    });

    expect(branch.id, 'branch-123');
    expect(branch.name, 'Central Kitchen');
    expect(branch.code, 'CK01');
    expect(branch.timeZoneId, 'Asia/Kolkata');
  });
}
